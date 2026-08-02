from fastapi import APIRouter, Depends
from app.models.schema import (
    ComplianceQueryRequest,
    GraphRAGResponse,
    GraphStatsResponse,
    GraphResetResponse,
    QARequest,
    QAResponse
)
from app.services.graph_rag import graph_rag_service
from app.services.neo4j_service import neo4j_service
from app.services.qdrant_service import qdrant_service
from app.services.qa_engine import qa_engine
from app.db.database import delete_all_documents
from app.api.v1.endpoints.auth import get_current_user, UserProfile

router = APIRouter()


@router.post("/ask", response_model=QAResponse, tags=["GraphRAG", "Question Answering"])
async def ask_question(
    request: QARequest,
    current_user: UserProfile = Depends(get_current_user)
):
    """
    Executes complete Question Answering system scoped to the authenticated user.
    """
    return await qa_engine.answer_question(request, user_id=current_user.id)


@router.post("/query", response_model=GraphRAGResponse, tags=["GraphRAG"])
async def query_graph_rag(
    request: ComplianceQueryRequest,
    current_user: UserProfile = Depends(get_current_user)
):
    """
    Executes GraphRAG retrieval over regulatory compliance knowledge graph & vectors scoped to the user.
    """
    return await graph_rag_service.query_knowledge_graph(request, user_id=current_user.id)


@router.get("/stats", response_model=GraphStatsResponse, tags=["GraphRAG"])
async def get_graph_statistics(current_user: UserProfile = Depends(get_current_user)):
    """
    Retrieves current Neo4j Knowledge Graph & Qdrant Vector database statistics for the user.
    """
    stats = neo4j_service.get_graph_stats(user_id=current_user.id)
    # Total vector points count is set to total chunks count for that user in Neo4j stats
    return stats


@router.post("/reset", response_model=GraphResetResponse, tags=["GraphRAG"])
async def reset_graph_and_vectors(current_user: UserProfile = Depends(get_current_user)):
    """
    Resets the backend state for the logged-in user:
    1. Wipes user's nodes & relationships in Neo4j.
    2. Clears user's vector points in Qdrant.
    3. Clears user's document metadata records in SQLite.
    """
    deleted_nodes = neo4j_service.delete_user_graph(user_id=current_user.id)
    qdrant_service.delete_user_points(user_id=current_user.id)
    deleted_docs = delete_all_documents(user_id=current_user.id)

    return GraphResetResponse(
        status="success",
        message="Your graph database nodes, vector collection points, and document registry were successfully reset.",
        deleted_nodes=deleted_nodes,
        deleted_relationships=0, # DETACH DELETE deletes relationships automatically
        deleted_documents=deleted_docs
    )
