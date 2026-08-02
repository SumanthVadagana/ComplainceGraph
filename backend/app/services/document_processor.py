import os
import uuid
import logging
from typing import List, Dict, Any, Optional
import pandas as pd

logger = logging.getLogger("compliance_rag.document_processor")


class DocumentChunk:
    def __init__(self, chunk_id: str, doc_id: str, text: str, chunk_index: int, metadata: Dict[str, Any]):
        self.chunk_id = chunk_id
        self.doc_id = doc_id
        self.text = text
        self.chunk_index = chunk_index
        self.metadata = metadata

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "doc_id": self.doc_id,
            "text": self.text,
            "chunk_index": self.chunk_index,
            "metadata": self.metadata,
        }


class DocumentProcessor:
    def __init__(self, chunk_size: int = 1000, overlap: int = 150):
        self.chunk_size = chunk_size
        self.overlap = overlap

    def process_file(self, doc_id: str, file_path: str, file_type: str) -> List[DocumentChunk]:
        """
        Parses multi-modal file and breaks content into DocumentChunk instances with metadata.
        """
        ext = file_type.lower().strip(".")
        if not ext and "." in file_path:
            ext = file_path.rsplit(".", 1)[-1].lower()

        logger.info(f"Processing document {doc_id} of type {ext} at {file_path}")

        if ext == "pdf":
            raw_segments = self._parse_pdf(file_path)
        elif ext in ["mp3", "wav", "m4a", "ogg", "flac", "audio"]:
            raw_segments = self._parse_audio(file_path)
        elif ext == "csv":
            raw_segments = self._parse_csv(file_path)
        elif ext in ["xlsx", "xls", "excel"]:
            raw_segments = self._parse_excel(file_path)
        elif ext in ["docx", "doc"]:
            raw_segments = self._parse_docx(file_path)
        else:  # txt, md, default
            raw_segments = self._parse_text(file_path)

        return self._create_chunks(doc_id, raw_segments)

    def _parse_pdf(self, file_path: str) -> List[Dict[str, Any]]:
        segments = []
        try:
            import fitz  # PyMuPDF
            doc = fitz.open(file_path)
            for page_num in range(len(doc)):
                page = doc[page_num]
                text = page.get_text("text").strip()
                if text:
                    segments.append({
                        "text": text,
                        "page_number": page_num + 1,
                        "source": f"Page {page_num + 1}"
                    })
            doc.close()
        except ImportError:
            logger.warning("PyMuPDF (fitz) not available, attempting pdfplumber fallback.")
            try:
                import pdfplumber
                with pdfplumber.open(file_path) as pdf:
                    for page_num, page in enumerate(pdf.pages):
                        text = page.extract_text() or ""
                        if text.strip():
                            segments.append({
                                "text": text.strip(),
                                "page_number": page_num + 1,
                                "source": f"Page {page_num + 1}"
                            })
            except Exception as e:
                logger.error(f"Error parsing PDF with pdfplumber: {e}")

        if not segments:
            segments = self._parse_text(file_path)

        return segments

    def _parse_audio(self, file_path: str) -> List[Dict[str, Any]]:
        segments = []
        try:
            import whisper
            model = whisper.load_model("base")
            result = model.transcribe(file_path)
            for seg in result.get("segments", []):
                segments.append({
                    "text": seg.get("text", "").strip(),
                    "timestamp_start": seg.get("start", 0),
                    "timestamp_end": seg.get("end", 0),
                    "source": f"Audio ({seg.get('start', 0):.1f}s - {seg.get('end', 0):.1f}s)"
                })
        except Exception as e:
            logger.warning(f"Whisper local transcription unavailable or failed ({e}). Generating metadata segment.")
            segments.append({
                "text": f"Audio recording transcription for file {os.path.basename(file_path)}. Compliance audio transcript placeholder.",
                "source": "Audio Transcript"
            })
        return segments

    def _parse_csv(self, file_path: str) -> List[Dict[str, Any]]:
        segments = []
        try:
            df = pd.read_csv(file_path)
            batch_size = 10
            total_rows = len(df)
            for i in range(0, total_rows, batch_size):
                batch_df = df.iloc[i : i + batch_size]
                text = batch_df.to_string(index=False)
                segments.append({
                    "text": f"CSV Data (Rows {i+1} to {min(i+batch_size, total_rows)} of {total_rows}):\n{text}",
                    "row_range": f"{i+1}-{min(i+batch_size, total_rows)}",
                    "source": f"CSV Rows {i+1}-{min(i+batch_size, total_rows)}"
                })
        except Exception as e:
            logger.error(f"Error parsing CSV: {e}")
            segments = self._parse_text(file_path)
        return segments

    def _parse_excel(self, file_path: str) -> List[Dict[str, Any]]:
        segments = []
        try:
            excel_file = pd.ExcelFile(file_path)
            for sheet_name in excel_file.sheet_names:
                df = pd.read_excel(excel_file, sheet_name=sheet_name)
                batch_size = 15
                total_rows = len(df)
                if total_rows == 0:
                    continue
                for i in range(0, total_rows, batch_size):
                    batch_df = df.iloc[i : i + batch_size]
                    text = batch_df.to_string(index=False)
                    segments.append({
                        "text": f"Sheet '{sheet_name}' (Rows {i+1}-{min(i+batch_size, total_rows)}):\n{text}",
                        "sheet_name": sheet_name,
                        "source": f"Sheet: {sheet_name}"
                    })
        except Exception as e:
            logger.error(f"Error parsing Excel file: {e}")
            segments = self._parse_text(file_path)
        return segments

    def _parse_docx(self, file_path: str) -> List[Dict[str, Any]]:
        segments = []
        try:
            import docx
            doc = docx.Document(file_path)
            full_text = []
            for p in doc.paragraphs:
                if p.text.strip():
                    full_text.append(p.text.strip())
            combined = "\n\n".join(full_text)
            if combined:
                segments.append({"text": combined, "source": "DOCX Document"})
        except Exception as e:
            logger.error(f"Error parsing DOCX: {e}")
            segments = self._parse_text(file_path)
        return segments

    def _parse_text(self, file_path: str) -> List[Dict[str, Any]]:
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read().strip()
                if content:
                    return [{"text": content, "source": "Text File"}]
        except Exception as e:
            logger.error(f"Error reading plain text file {file_path}: {e}")
        return [{"text": f"Empty or unparseable content for file {os.path.basename(file_path)}", "source": "File"}]

    def _create_chunks(self, doc_id: str, segments: List[Dict[str, Any]]) -> List[DocumentChunk]:
        chunks: List[DocumentChunk] = []
        global_chunk_idx = 0

        for seg in segments:
            text = seg["text"]
            seg_meta = {k: v for k, v in seg.items() if k != "text"}

            if len(text) <= self.chunk_size:
                chunk_id = f"chk_{doc_id}_{global_chunk_idx}"
                chunks.append(DocumentChunk(
                    chunk_id=chunk_id,
                    doc_id=doc_id,
                    text=text,
                    chunk_index=global_chunk_idx,
                    metadata=seg_meta
                ))
                global_chunk_idx += 1
            else:
                start = 0
                while start < len(text):
                    end = start + self.chunk_size
                    chunk_text = text[start:end]
                    chunk_id = f"chk_{doc_id}_{global_chunk_idx}"
                    
                    chunk_meta = dict(seg_meta)
                    chunk_meta["char_offset"] = start
                    
                    chunks.append(DocumentChunk(
                        chunk_id=chunk_id,
                        doc_id=doc_id,
                        text=chunk_text,
                        chunk_index=global_chunk_idx,
                        metadata=chunk_meta
                    ))
                    global_chunk_idx += 1
                    start += (self.chunk_size - self.overlap)

        return chunks


document_processor = DocumentProcessor()
