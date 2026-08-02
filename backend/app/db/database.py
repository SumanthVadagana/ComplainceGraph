import sqlite3
import os
from typing import Optional, List, Dict, Any

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "compliance_rag.db"))


def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            hashed_password TEXT NOT NULL,
            organization TEXT DEFAULT '',
            role TEXT DEFAULT 'Auditor',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            filename TEXT NOT NULL,
            file_type TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            file_path TEXT NOT NULL,
            status TEXT DEFAULT 'UPLOADED',
            chunks_count INTEGER DEFAULT 0,
            entities_count INTEGER DEFAULT 0,
            relationships_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    conn.commit()

    # Migration: Add user_id to documents if not already present
    try:
        cursor.execute("ALTER TABLE documents ADD COLUMN user_id TEXT")
        conn.commit()
    except sqlite3.OperationalError:
        # Column already exists
        pass

    conn.close()


def insert_document(doc_id: str, filename: str, file_type: str, file_size: int, file_path: str, user_id: str) -> Dict[str, Any]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO documents (id, filename, file_type, file_size, file_path, status, user_id)
        VALUES (?, ?, ?, ?, ?, 'UPLOADED', ?)
        """,
        (doc_id, filename, file_type, file_size, file_path, user_id),
    )
    conn.commit()
    cursor.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else {}


def update_document_status(doc_id: str, status: str, chunks_count: int = 0, entities_count: int = 0, relationships_count: int = 0):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        UPDATE documents
        SET status = ?, chunks_count = ?, entities_count = ?, relationships_count = ?
        WHERE id = ?
        """,
        (status, chunks_count, entities_count, relationships_count, doc_id),
    )
    conn.commit()
    conn.close()


def get_document_by_id(doc_id: str, user_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    if user_id:
        cursor.execute("SELECT * FROM documents WHERE id = ? AND user_id = ?", (doc_id, user_id))
    else:
        cursor.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None


def list_documents(user_id: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    if user_id:
        cursor.execute("SELECT * FROM documents WHERE user_id = ? ORDER BY created_at DESC", (user_id,))
    else:
        cursor.execute("SELECT * FROM documents ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]


def delete_all_documents(user_id: Optional[str] = None) -> int:
    conn = get_db_connection()
    cursor = conn.cursor()
    if user_id:
        cursor.execute("DELETE FROM documents WHERE user_id = ?", (user_id,))
    else:
        cursor.execute("DELETE FROM documents")
    deleted_count = cursor.rowcount
    conn.commit()
    conn.close()
    return deleted_count


# Ensure DB is initialized on module load
init_db()
