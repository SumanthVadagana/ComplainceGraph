import os
import uuid
import time
import logging
import tempfile
from typing import List
from fastapi import APIRouter, UploadFile, File, HTTPException, status, Depends
from app.core.config import settings
from app.models.schema import DocumentUploadResponse, DocumentProcessResponse, DocumentInfo
from app.db.database import (
    insert_document,
    get_document_by_id,
    list_documents,
    update_document_status
)
from app.services.document_processor import document_processor, DocumentChunk
from app.services.extraction_service import extraction_service
from app.services.neo4j_service import neo4j_service
from app.services.qdrant_service import qdrant_service
from app.api.v1.endpoints.auth import get_current_user, UserProfile

# Import Firestore
from firebase_admin import firestore

logger = logging.getLogger("compliance_rag.api.documents")
router = APIRouter()

ALLOWED_EXTENSIONS = {
    "pdf", "csv", "xlsx", "xls", "txt", "md", "docx", "doc",
    "mp3", "wav", "m4a", "ogg", "flac"
}


@router.post("/upload", response_model=DocumentUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    current_user: UserProfile = Depends(get_current_user)
):
    """
    Multi-modal Document Upload API.
    Parses incoming documents immediately to text chunks and stores the text directly in Firestore.
    Does not save the raw binary file in the cloud.
    """
    filename = file.filename or "uploaded_document"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file extension '.{ext}'. Supported types: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )

    doc_id = f"doc_{uuid.uuid4().hex[:12]}"
    temp_local_file_path = None
    
    try:
        contents = await file.read()
        file_size = len(contents)

        if file_size > settings.MAX_FILE_SIZE_MB * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File size exceeds maximum allowed size of {settings.MAX_FILE_SIZE_MB}MB."
            )

        # 1. Save uploaded file stream to a temporary local file to parse it
        suffix = f".{ext}" if ext else ".txt"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            temp_file.write(contents)
            temp_local_file_path = temp_file.name

        # 2. Parse file immediately to text chunks
        logger.info(f"Parsing document {filename} to text chunks immediately...")
        chunks = document_processor.process_file(doc_id, temp_local_file_path, ext or "txt")
        
        # Tag user_id onto chunk metadata
        for chunk in chunks:
            chunk.metadata["user_id"] = current_user.id
            chunk.metadata["filename"] = filename

        # 3. Store the parsed text chunks in Cloud Firestore if enabled
        is_firestore_stored = False
        if settings.USE_FIREBASE:
            try:
                db = firestore.client()
                doc_ref = db.collection("users").document(current_user.id).collection("documents").document(doc_id)
                doc_ref.set({
                    "id": doc_id,
                    "filename": filename,
                    "file_type": ext,
                    "file_size": file_size,
                    "status": "UPLOADED",
                    "chunks_count": len(chunks),
                    "created_at": firestore.SERVER_TIMESTAMP
                })

                # Upload individual chunks
                for chk in chunks:
                    doc_ref.collection("chunks").document(chk.chunk_id).set({
                        "chunk_id": chk.chunk_id,
                        "text": chk.text,
                        "chunk_index": chk.chunk_index,
                        "metadata": chk.metadata
                    })
                
                file_path = f"firestore://users/{current_user.id}/documents/{doc_id}"
                is_firestore_stored = True
                logger.info(f"Successfully stored parsed text chunks for {filename} in Cloud Firestore.")
            except Exception as e:
                logger.error(f"Error saving to Cloud Firestore: {e}")
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=f"Failed to store document text in Firestore database: {str(e)}"
                )

        # Local fallback if Firebase not configured
        if not is_firestore_stored:
            os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
            saved_filename = f"{doc_id}_{filename}"
            file_path = os.path.join(settings.UPLOAD_DIR, saved_filename)
            with open(file_path, "wb") as f:
                f.write(contents)
            file_path = os.path.abspath(file_path)
            logger.info(f"Saved binary locally to path: {file_path}")

        # Insert metadata into SQLite scoped by user_id
        doc_record = insert_document(
            doc_id=doc_id,
            filename=filename,
            file_type=ext or "txt",
            file_size=file_size,
            file_path=file_path,
            user_id=current_user.id
        )

        return DocumentUploadResponse(
            document_id=doc_id,
            filename=filename,
            file_type=ext,
            file_size=file_size,
            status="UPLOADED",
            created_at=str(doc_record.get("created_at", "")),
            message="Document text successfully parsed and registered."
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error uploading and parsing document: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to upload document: {str(e)}")
    
    finally:
        # Always clean up temporary files immediately after parsing
        if temp_local_file_path and os.path.exists(temp_local_file_path):
            try:
                os.remove(temp_local_file_path)
                logger.info(f"Cleaned up temporary upload file: {temp_local_file_path}")
            except Exception as e:
                logger.warning(f"Failed to delete temp file {temp_local_file_path}: {e}")


@router.post("/process/{document_id}", response_model=DocumentProcessResponse)
async def process_document(
    document_id: str,
    current_user: UserProfile = Depends(get_current_user)
):
    """
    Processes pre-parsed document text chunks:
    1. Loads text chunks from Cloud Firestore (or falls back to local parsing).
    2. Embedding creation and storage in Qdrant vector database.
    3. LLM Entity + Relationship + Evidence extraction.
    4. Hierarchical and evidence-linked graph storage in Neo4j.
    """
    doc_record = get_document_by_id(document_id, user_id=current_user.id)
    if not doc_record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Document '{document_id}' not found.")

    start_time = time.time()
    file_path = doc_record["file_path"]
    file_type = doc_record["file_type"]
    filename = doc_record["filename"]

    chunks: List[DocumentChunk] = []

    try:
        # 1. Retrieve pre-parsed text chunks from Firestore if path is firestore://
        if file_path.startswith("firestore://"):
            logger.info(f"Retrieving parsed chunks from Cloud Firestore for document {document_id}...")
            db = firestore.client()
            doc_ref = db.collection("users").document(current_user.id).collection("documents").document(document_id)
            chunks_ref = doc_ref.collection("chunks").order_by("chunk_index")
            chunks_docs = chunks_ref.stream()
            
            for d in chunks_docs:
                val = d.to_dict()
                chunks.append(DocumentChunk(
                    chunk_id=val["chunk_id"],
                    doc_id=document_id,
                    text=val["text"],
                    chunk_index=val["chunk_index"],
                    metadata=val["metadata"]
                ))
            logger.info(f"Retrieved {len(chunks)} chunks from Cloud Firestore.")
        else:
            # Local disk parsing fallback
            if not os.path.exists(file_path):
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Document file at path '{file_path}' does not exist.")
            chunks = document_processor.process_file(document_id, file_path, file_type)
            # Tag user_id onto chunk metadata
            for chunk in chunks:
                chunk.metadata["user_id"] = current_user.id
                chunk.metadata["filename"] = filename

        if not chunks:
            raise HTTPException(status_code=400, detail="No text chunks found in document for processing.")

        # Update status to PROCESSING
        update_document_status(document_id, "PROCESSING")

        # 2. Qdrant Vector Embeddings Storage
        qdrant_service.upsert_chunks(chunks)

        # 3. LLM Entity + Relationship + Evidence Extraction
        extraction_res = extraction_service.extract_from_chunks(chunks)

        # 4. Neo4j Graph Database Persistence scoped by user_id
        neo4j_service.store_document_graph(
            doc_id=document_id,
            doc_filename=filename,
            doc_type=file_type,
            chunks=chunks,
            entities=extraction_res.entities,
            relationships=extraction_res.relationships,
            user_id=current_user.id
        )

        elapsed = round(time.time() - start_time, 2)

        # Update SQLite DB status
        update_document_status(
            doc_id=document_id,
            status="PROCESSED",
            chunks_count=len(chunks),
            entities_count=len(extraction_res.entities),
            relationships_count=len(extraction_res.relationships)
        )

        # Sync PROCESSED status to Cloud Firestore if active
        if file_path.startswith("firestore://"):
            try:
                db = firestore.client()
                doc_ref = db.collection("users").document(current_user.id).collection("documents").document(document_id)
                doc_ref.update({
                    "status": "PROCESSED",
                    "chunks_count": len(chunks),
                    "entities_count": len(extraction_res.entities),
                    "relationships_count": len(extraction_res.relationships)
                })
            except Exception as fe:
                logger.warning(f"Failed to sync status update back to Firestore: {fe}")

        return DocumentProcessResponse(
            document_id=document_id,
            filename=filename,
            status="PROCESSED",
            chunks_processed=len(chunks),
            entities_extracted=len(extraction_res.entities),
            relationships_extracted=len(extraction_res.relationships),
            processing_time_sec=elapsed,
            message="Document parsed, chunked, vector-indexed, and graph-stored successfully."
        )

    except Exception as e:
        logger.error(f"Error processing document {document_id}: {e}")
        update_document_status(document_id, "FAILED")
        raise HTTPException(status_code=500, detail=f"Failed to process document: {str(e)}")


@router.get("", response_model=List[DocumentInfo])
async def list_all_documents(current_user: UserProfile = Depends(get_current_user)):
    """
    Lists all uploaded and processed documents belonging to the authenticated user.
    """
    docs = list_documents(user_id=current_user.id)
    return [
        DocumentInfo(
            id=d["id"],
            filename=d["filename"],
            file_type=d["file_type"],
            file_size=d["file_size"],
            file_path=d["file_path"],
            status=d["status"],
            chunks_count=d["chunks_count"],
            entities_count=d["entities_count"],
            relationships_count=d["relationships_count"],
            created_at=str(d["created_at"])
        )
        for d in docs
    ]


@router.get("/{document_id}", response_model=DocumentInfo)
async def get_document_details(
    document_id: str,
    current_user: UserProfile = Depends(get_current_user)
):
    """
    Retrieves metadata for a specific document belonging to the user.
    """
    d = get_document_by_id(document_id, user_id=current_user.id)
    if not d:
        raise HTTPException(status_code=404, detail=f"Document '{document_id}' not found.")
    return DocumentInfo(
        id=d["id"],
        filename=d["filename"],
        file_type=d["file_type"],
        file_size=d["file_size"],
        file_path=d["file_path"],
        status=d["status"],
        chunks_count=d["chunks_count"],
        entities_count=d["entities_count"],
        relationships_count=d["relationships_count"],
        created_at=str(d["created_at"])
    )
