import math
import uuid
import hashlib
import logging
import json
import os
from typing import List, Dict, Any, Optional
from app.core.config import settings
from app.services.document_processor import DocumentChunk

logger = logging.getLogger("compliance_rag.qdrant_service")


class QdrantService:
    def __init__(self):
        self.collection_name = settings.QDRANT_COLLECTION or "compliance_chunks"
        self.dim = settings.EMBEDDING_DIM or 1536
        self._client = None
        self.mock_file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "mock_vectors.json"))
        self._load_mock_vectors()

    def _load_mock_vectors(self):
        if os.path.exists(self.mock_file_path):
            try:
                with open(self.mock_file_path, "r", encoding="utf-8") as f:
                    self._mock_points = json.load(f)
                    logger.info(f"Loaded persistent mock vector collection from {self.mock_file_path}")
                    return
            except Exception as e:
                logger.error(f"Error loading mock vectors: {e}")
        self._mock_points = {}

    def _save_mock_vectors(self):
        try:
            with open(self.mock_file_path, "w", encoding="utf-8") as f:
                json.dump(self._mock_points, f, indent=2, ensure_ascii=False)
                logger.info(f"Saved mock vector collection copy to {self.mock_file_path}")
        except Exception as e:
            logger.error(f"Error saving mock vectors: {e}")

    def get_client(self):
        if self._client is None:
            try:
                from qdrant_client import QdrantClient

                if settings.QDRANT_IN_MEMORY:
                    logger.info("Initializing in-memory Qdrant Client...")
                    self._client = QdrantClient(":memory:")
                elif settings.QDRANT_API_KEY:
                    url = settings.QDRANT_URL or f"https://{settings.QDRANT_HOST}"
                    logger.info(f"Connecting to Cloud Qdrant cluster at {url}...")
                    self._client = QdrantClient(url=url, api_key=settings.QDRANT_API_KEY)
                else:
                    logger.info(f"Connecting to Qdrant at {settings.QDRANT_HOST}:{settings.QDRANT_PORT}...")
                    self._client = QdrantClient(host=settings.QDRANT_HOST, port=settings.QDRANT_PORT)

                self._ensure_collection()
            except Exception as e:
                logger.warning(f"Failed to initialize QdrantClient ({e}). Using mock in-memory vector storage.")
                self._client = None
        return self._client

    def _ensure_collection(self):
        if not self._client:
            return
        try:
            from qdrant_client.http import models
            collections = self._client.get_collections().collections
            names = [c.name for c in collections]

            if self.collection_name not in names:
                self._client.create_collection(
                    collection_name=self.collection_name,
                    vectors_config=models.VectorParams(size=self.dim, distance=models.Distance.COSINE)
                )
                logger.info(f"Created Qdrant collection '{self.collection_name}'.")
        except Exception as e:
            logger.error(f"Error ensuring Qdrant collection: {e}")

    def generate_embedding(self, text: str) -> List[float]:
        has_keys = (
            settings.OPENAI_API_KEY or
            settings.GEMINI_API_KEY_1 or
            settings.GEMINI_API_KEY_2 or
            settings.GEMINI_API_KEY_3
        )
        if has_keys:
            try:
                from app.services.llm_service import call_gemini_with_fallback
                def _call_embeddings(client):
                    resp = client.embeddings.create(input=text, model=settings.EMBEDDING_MODEL)
                    return resp.data[0].embedding
                return call_gemini_with_fallback(_call_embeddings)
            except Exception as e:
                logger.warning(f"Embedding generation failed ({e}). Using deterministic fallback embedding.")

        return self._generate_fallback_embedding(text)

    def _generate_fallback_embedding(self, text: str) -> List[float]:
        """
        Generates a deterministic vector based on text hash.
        """
        vec = []
        h = hashlib.sha256(text.encode("utf-8")).digest()
        for i in range(self.dim):
            val = float(h[i % len(h)]) * math.sin(i + 1)
            vec.append(val)
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]

    def upsert_chunks(self, chunks: List[DocumentChunk]):
        client = self.get_client()

        for chk in chunks:
            embedding = self.generate_embedding(chk.text)
            payload = {
                "chunk_id": chk.chunk_id,
                "doc_id": chk.doc_id,
                "text": chk.text,
                "chunk_index": chk.chunk_index,
                "metadata": chk.metadata
            }

            # Store in mock point dict
            self._mock_points[chk.chunk_id] = {
                "id": chk.chunk_id,
                "vector": embedding,
                "payload": payload
            }

            if client:
                try:
                    from qdrant_client.http import models
                    point_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, chk.chunk_id))
                    client.upsert(
                        collection_name=self.collection_name,
                        points=[
                            models.PointStruct(
                                id=point_id,
                                vector=embedding,
                                payload=payload
                            )
                        ]
                    )
                except Exception as e:
                    logger.error(f"Error upserting point to Qdrant: {e}")

        self._save_mock_vectors()
        logger.info(f"Upserted {len(chunks)} chunk vectors to Qdrant.")

    def search_chunks(self, query: str, user_id: Optional[str] = None, top_k: int = 5) -> List[Dict[str, Any]]:
        client = self.get_client()
        query_vec = self.generate_embedding(query)

        if client:
            try:
                from qdrant_client.http import models
                qdrant_filter = None
                if user_id:
                    qdrant_filter = models.Filter(
                        must=[
                            models.FieldCondition(
                                key="metadata.user_id",
                                match=models.MatchValue(value=user_id)
                            )
                        ]
                    )

                if hasattr(client, "query_points"):
                    res = client.query_points(
                        collection_name=self.collection_name,
                        query=query_vec,
                        query_filter=qdrant_filter,
                        limit=top_k
                    )
                    return [p.payload for p in res.points if hasattr(p, "payload")]
                elif hasattr(client, "search"):
                    results = client.search(
                        collection_name=self.collection_name,
                        query_vector=query_vec,
                        query_filter=qdrant_filter,
                        limit=top_k
                    )
                    return [r.payload for r in results if hasattr(r, "payload")]
            except Exception as e:
                logger.error(f"Error searching Qdrant: {e}")

        # Fallback search over mock points using dot product similarity
        scored = []
        for p in self._mock_points.values():
            if user_id and p["payload"].get("metadata", {}).get("user_id") != user_id:
                continue
            vec = p["vector"]
            score = sum(a * b for a, b in zip(query_vec, vec))
            scored.append((score, p["payload"]))
        scored.sort(key=lambda x: x[0], reverse=True)
        return [item[1] for item in scored[:top_k]]

    def get_vector_count(self) -> int:
        client = self.get_client()
        if client:
            try:
                res = client.get_collection(self.collection_name)
                return res.points_count or len(self._mock_points)
            except Exception as e:
                logger.error(f"Error getting Qdrant point count: {e}")
        return len(self._mock_points)

    def delete_user_points(self, user_id: str):
        # Clear mock points
        for chk_id in list(self._mock_points.keys()):
            if self._mock_points[chk_id]["payload"].get("metadata", {}).get("user_id") == user_id:
                del self._mock_points[chk_id]

        self._save_mock_vectors()

        client = self.get_client()
        if client:
            try:
                from qdrant_client.http import models
                client.delete(
                    collection_name=self.collection_name,
                    points_selector=models.FilterSelector(
                        filter=models.Filter(
                            must=[
                                models.FieldCondition(
                                    key="metadata.user_id",
                                    match=models.MatchValue(value=user_id)
                                )
                            ]
                        )
                    )
                )
                logger.info(f"Deleted vector points for user {user_id}.")
            except Exception as e:
                logger.error(f"Error deleting Qdrant points for user {user_id}: {e}")

    def reset_collection(self) -> int:
        deleted = len(self._mock_points)
        self._mock_points.clear()
        self._save_mock_vectors()
        client = self.get_client()
        if client:
            try:
                client.delete_collection(self.collection_name)
                self._ensure_collection()
                logger.info(f"Reset Qdrant collection '{self.collection_name}'.")
            except Exception as e:
                logger.error(f"Error resetting Qdrant collection: {e}")
        return deleted


qdrant_service = QdrantService()
