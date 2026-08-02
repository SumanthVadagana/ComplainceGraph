import logging
import json
import os
import re
from typing import List, Dict, Any, Optional
from app.core.config import settings
from app.models.schema import (
    ExtractedEntity,
    ExtractedRelationship,
    GraphStatsResponse,
    GraphResetResponse,
    ReasoningPath,
    GraphNode
)
from app.services.document_processor import DocumentChunk

logger = logging.getLogger("compliance_rag.neo4j_service")


class Neo4jService:
    def __init__(self):
        self.uri = settings.NEO4J_URI
        self.user = settings.NEO4J_USER
        self.password = settings.NEO4J_PASSWORD
        self._driver = None
        self.mock_file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "mock_graph.json"))
        self._load_mock_graph()

    def _load_mock_graph(self):
        if os.path.exists(self.mock_file_path):
            try:
                with open(self.mock_file_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self._mock_nodes = data.get("nodes", {})
                    self._mock_edges = data.get("edges", [])
                    self._mock_docs = data.get("docs", {})
                    self._mock_chunks = data.get("chunks", {})
                    logger.info(f"Loaded persistent mock graph database from {self.mock_file_path}")
                    return
            except Exception as e:
                logger.error(f"Error loading mock graph database file: {e}")
        
        self._mock_nodes = {}
        self._mock_edges = []
        self._mock_docs = {}
        self._mock_chunks = {}

    def _save_mock_graph(self):
        try:
            with open(self.mock_file_path, "w", encoding="utf-8") as f:
                json.dump({
                    "nodes": self._mock_nodes,
                    "edges": self._mock_edges,
                    "docs": self._mock_docs,
                    "chunks": self._mock_chunks
                }, f, indent=2, ensure_ascii=False)
                logger.info(f"Successfully saved mock graph database copy to {self.mock_file_path}")
        except Exception as e:
            logger.error(f"Error saving mock graph database file: {e}")

    def get_driver(self):
        if self._driver is None:
            try:
                from neo4j import GraphDatabase
                self._driver = GraphDatabase.driver(self.uri, auth=(self.user, self.password))
                self._driver.verify_connectivity()
                logger.info("Successfully connected to Neo4j database.")
            except Exception as e:
                logger.warning(f"Could not connect to Neo4j instance at {self.uri}: {e}. Operating in mock graph mode.")
                self._driver = None
        return self._driver

    def store_document_graph(
        self,
        doc_id: str,
        doc_filename: str,
        doc_type: str,
        chunks: List[DocumentChunk],
        entities: List[ExtractedEntity],
        relationships: List[ExtractedRelationship],
        user_id: str
    ):
        driver = self.get_driver()

        # Update persistent mocks
        self._mock_docs[doc_id] = {"id": doc_id, "filename": doc_filename, "type": doc_type, "user_id": user_id}
        for chk in chunks:
            self._mock_chunks[chk.chunk_id] = {**chk.to_dict(), "user_id": user_id}
        for ent in entities:
            self._mock_nodes[ent.id] = {**ent.model_dump(), "user_id": user_id}
        for rel in relationships:
            self._mock_edges.append({**rel.model_dump(), "user_id": user_id})
        
        self._save_mock_graph()

        if not driver:
            logger.info(f"Stored {len(chunks)} chunks, {len(entities)} entities, and {len(relationships)} relationships in mock graph store.")
            return

        try:
            with driver.session() as session:
                # 1. Merge Document Node
                session.run(
                    """
                    MERGE (d:Document {id: $doc_id, user_id: $user_id})
                    SET d.filename = $filename, d.file_type = $file_type, d.updated_at = datetime()
                    """,
                    doc_id=doc_id, filename=doc_filename, file_type=doc_type, user_id=user_id
                )

                # 2. Merge Chunks and Link to Doc
                for chk in chunks:
                    session.run(
                        """
                        MATCH (d:Document {id: $doc_id, user_id: $user_id})
                        MERGE (c:Chunk {id: $chunk_id, user_id: $user_id})
                        SET c.text = $text, c.chunk_index = $chunk_index, c.doc_id = $doc_id
                        MERGE (d)-[:HAS_CHUNK]->(c)
                        """,
                        doc_id=doc_id, chunk_id=chk.chunk_id, text=chk.text, chunk_index=chk.chunk_index, user_id=user_id
                    )

                # 3. Merge Entities and Link to Chunk evidence
                for ent in entities:
                    session.run(
                        """
                        MERGE (e:Entity {id: $ent_id, user_id: $user_id})
                        SET e.name = $name, e.category = $category, e.properties = $properties
                        """,
                        ent_id=ent.id, name=ent.name, category=ent.category, properties=str(ent.properties), user_id=user_id
                    )
                    if ent.evidence_chunk_id:
                        session.run(
                            """
                            MATCH (c:Chunk {id: $chunk_id, user_id: $user_id})
                            MATCH (e:Entity {id: $ent_id, user_id: $user_id})
                            MERGE (e)-[:EXTRACTED_FROM {evidence_quote: $quote}]->(c)
                            """,
                            chunk_id=ent.evidence_chunk_id, ent_id=ent.id, quote=ent.evidence_quote or "", user_id=user_id
                        )

                # 4. Merge Relationships
                for rel in relationships:
                    rel_type = "".join([c if c.isalnum() or c == "_" else "_" for c in rel.relationship_type.upper()])
                    cypher = f"""
                        MATCH (src:Entity {{id: $src_id, user_id: $user_id}})
                        MATCH (tgt:Entity {{id: $tgt_id, user_id: $user_id}})
                        MERGE (src)-[r:{rel_type}]->(tgt)
                        SET r.evidence_quote = $quote, r.chunk_id = $chunk_id
                    """
                    session.run(
                        cypher,
                        src_id=rel.source_id,
                        tgt_id=rel.target_id,
                        quote=rel.evidence_quote or "",
                        chunk_id=rel.evidence_chunk_id or "",
                        user_id=user_id
                    )

            logger.info("Successfully persisted graph data to Neo4j.")

        except Exception as e:
            logger.error(f"Error persisting graph data to Neo4j: {e}")

    def traverse_graph_for_query(self, query_tokens: List[str], user_id: Optional[str] = None, top_k: int = 5) -> Dict[str, Any]:
        """
        Traverses Neo4j graph for related entities and reasoning paths matching query keywords and user scope.
        """
        driver = self.get_driver()

        reasoning_paths: List[ReasoningPath] = []
        related_entities: List[GraphNode] = []

        if driver:
            try:
                # Filter query by building dynamic WHERE matches for tokens (case-insensitive keyword matching)
                conditions = []
                params = {"user_id": user_id or ""}
                for idx, token in enumerate(query_tokens):
                    param_name = f"tok_{idx}"
                    conditions.append(f"toLower(src.name) CONTAINS ${param_name} OR toLower(tgt.name) CONTAINS ${param_name}")
                    params[param_name] = token.lower()
                
                where_clause = ""
                if conditions:
                    where_clause = "AND (" + " OR ".join(conditions) + ")"

                with driver.session() as session:
                    # Cypher traversal query scoped by user_id and query keyword matching
                    cypher = f"""
                    MATCH (src:Entity {{user_id: $user_id}})-[r]->(tgt:Entity {{user_id: $user_id}})
                    WHERE NOT type(r) IN ['HAS_CHUNK', 'EXTRACTED_FROM'] {where_clause}
                    RETURN src.id as src_id, src.name as src_name, src.category as src_cat,
                           type(r) as rel_type, r.evidence_quote as quote,
                           tgt.id as tgt_id, tgt.name as tgt_name, tgt.category as tgt_cat
                    LIMIT $limit
                    """
                    res = session.run(cypher, **{**params, "limit": top_k * 2})

                    seen_nodes = set()
                    for row in res:
                        src_name = row["src_name"] or row["src_id"]
                        tgt_name = row["tgt_name"] or row["tgt_id"]

                        reasoning_paths.append(ReasoningPath(
                            source_entity=src_name,
                            source_category=row["src_cat"] or "Entity",
                            relationship=row["rel_type"] or "RELATED_TO",
                            target_entity=tgt_name,
                            target_category=row["tgt_cat"] or "Entity",
                            evidence_quote=row["quote"]
                        ))

                        if row["src_id"] not in seen_nodes:
                            seen_nodes.add(row["src_id"])
                            related_entities.append(GraphNode(
                                id=row["src_id"],
                                label=src_name,
                                category=row["src_cat"] or "Entity"
                            ))

                        if row["tgt_id"] not in seen_nodes:
                            seen_nodes.add(row["tgt_id"])
                            related_entities.append(GraphNode(
                                id=row["tgt_id"],
                                label=tgt_name,
                                category=row["tgt_cat"] or "Entity"
                            ))

            except Exception as e:
                logger.error(f"Error executing Cypher graph traversal: {e}")

        # Fallback to mock graph traversal matching user_id and query tokens
        if not reasoning_paths:
            seen_nodes = set()
            filtered_edges = [r for r in self._mock_edges if not user_id or r.get("user_id") == user_id]
            
            matched_edges = []
            for r in filtered_edges:
                src_ent = self._mock_nodes.get(r.get("source_id", ""), {})
                tgt_ent = self._mock_nodes.get(r.get("target_id", ""), {})
                src_name = src_ent.get("name", "").lower()
                tgt_name = tgt_ent.get("name", "").lower()
                
                # Check if any token matches
                has_match = False
                if not query_tokens:
                    has_match = True
                else:
                    for tok in query_tokens:
                        if tok in src_name or tok in tgt_name:
                            has_match = True
                            break
                if has_match:
                    matched_edges.append(r)
            
            # Fallback to general edges if no token matches
            if not matched_edges:
                matched_edges = filtered_edges

            for r in matched_edges[:top_k * 2]:
                src_id = r.get("source_id", "")
                tgt_id = r.get("target_id", "")

                src_ent = self._mock_nodes.get(src_id, {})
                tgt_ent = self._mock_nodes.get(tgt_id, {})

                src_name = src_ent.get("name", src_id)
                tgt_name = tgt_ent.get("name", tgt_id)

                reasoning_paths.append(ReasoningPath(
                    source_entity=src_name,
                    source_category=src_ent.get("category", "Entity"),
                    relationship=r.get("relationship_type", "RELATED_TO"),
                    target_entity=tgt_name,
                    target_category=tgt_ent.get("category", "Entity"),
                    evidence_quote=r.get("evidence_quote") or src_ent.get("evidence_quote")
                ))

                if src_id and src_id not in seen_nodes:
                    seen_nodes.add(src_id)
                    related_entities.append(GraphNode(
                        id=src_id,
                        label=src_name,
                        category=src_ent.get("category", "Entity"),
                        properties=src_ent.get("properties", {})
                    ))

                if tgt_id and tgt_id not in seen_nodes:
                    seen_nodes.add(tgt_id)
                    related_entities.append(GraphNode(
                        id=tgt_id,
                        label=tgt_name,
                        category=tgt_ent.get("category", "Entity"),
                        properties=tgt_ent.get("properties", {})
                    ))

        return {
            "reasoning_paths": reasoning_paths[:top_k],
            "related_entities": related_entities[:top_k]
        }

    def get_graph_stats(self, user_id: Optional[str] = None) -> GraphStatsResponse:
        driver = self.get_driver()

        if not driver:
            filtered_nodes = [e for e in self._mock_nodes.values() if not user_id or e.get("user_id") == user_id]
            filtered_edges = [r for r in self._mock_edges if not user_id or r.get("user_id") == user_id]
            filtered_docs = [d for d in self._mock_docs.values() if not user_id or d.get("user_id") == user_id]
            filtered_chunks = [c for c in self._mock_chunks.values() if not user_id or c.get("user_id") == user_id]

            entity_cats: Dict[str, int] = {}
            for e in filtered_nodes:
                cat = e.get("category", "Unknown")
                entity_cats[cat] = entity_cats.get(cat, 0) + 1

            rel_types: Dict[str, int] = {}
            for r in filtered_edges:
                rt = r.get("relationship_type", "UNKNOWN")
                rel_types[rt] = rel_types.get(rt, 0) + 1

            return GraphStatsResponse(
                total_documents=len(filtered_docs),
                total_chunks=len(filtered_chunks),
                total_entities=len(filtered_nodes),
                total_relationships=len(filtered_edges),
                entities_by_category=entity_cats,
                relationships_by_type=rel_types,
                total_vector_points=len(filtered_chunks),
                neo4j_connected=False,
                qdrant_connected=False
            )

        try:
            with driver.session() as session:
                docs_res = session.run(
                    "MATCH (d:Document {user_id: $user_id}) RETURN count(d) as cnt",
                    user_id=user_id or ""
                ).single()
                total_docs = docs_res["cnt"] if docs_res else 0

                chunks_res = session.run(
                    "MATCH (c:Chunk {user_id: $user_id}) RETURN count(c) as cnt",
                    user_id=user_id or ""
                ).single()
                total_chunks = chunks_res["cnt"] if chunks_res else 0

                ents_res = session.run(
                    "MATCH (e:Entity {user_id: $user_id}) RETURN count(e) as cnt",
                    user_id=user_id or ""
                ).single()
                total_ents = ents_res["cnt"] if ents_res else 0

                rels_res = session.run(
                    """
                    MATCH (src:Entity {user_id: $user_id})-[r]->(tgt:Entity {user_id: $user_id})
                    WHERE NOT type(r) IN ['HAS_CHUNK', 'EXTRACTED_FROM']
                    RETURN count(r) as cnt
                    """,
                    user_id=user_id or ""
                ).single()
                total_rels = rels_res["cnt"] if rels_res else 0

                cat_res = session.run(
                    "MATCH (e:Entity {user_id: $user_id}) RETURN e.category as category, count(e) as cnt",
                    user_id=user_id or ""
                )
                entities_by_category = {row["category"] or "Uncategorized": row["cnt"] for row in cat_res}

                rel_type_res = session.run(
                    """
                    MATCH (src:Entity {user_id: $user_id})-[r]->(tgt:Entity {user_id: $user_id})
                    WHERE NOT type(r) IN ['HAS_CHUNK', 'EXTRACTED_FROM']
                    RETURN type(r) as rel_type, count(r) as cnt
                    """,
                    user_id=user_id or ""
                )
                relationships_by_type = {row["rel_type"]: row["cnt"] for row in rel_type_res}

                return GraphStatsResponse(
                    total_documents=total_docs,
                    total_chunks=total_chunks,
                    total_entities=total_ents,
                    total_relationships=total_rels,
                    entities_by_category=entities_by_category,
                    relationships_by_type=relationships_by_type,
                    total_vector_points=total_chunks,
                    neo4j_connected=True,
                    qdrant_connected=True
                )
        except Exception as e:
            logger.error(f"Error querying Neo4j stats: {e}")
            return GraphStatsResponse(
                total_documents=0,
                total_chunks=0,
                total_entities=0,
                total_relationships=0,
                entities_by_category={},
                relationships_by_type={},
                neo4j_connected=False,
                qdrant_connected=False
            )

    def delete_user_graph(self, user_id: str) -> int:
        driver = self.get_driver()

        # Remove from persistent mocks
        self._mock_docs = {k: v for k, v in self._mock_docs.items() if v.get("user_id") != user_id}
        self._mock_chunks = {k: v for k, v in self._mock_chunks.items() if v.get("user_id") != user_id}
        self._mock_nodes = {k: v for k, v in self._mock_nodes.items() if v.get("user_id") != user_id}
        self._mock_edges = [r for r in self._mock_edges if r.get("user_id") != user_id]
        
        self._save_mock_graph()
        deleted_count = len(self._mock_nodes)

        if driver:
            try:
                with driver.session() as session:
                    res = session.run("MATCH (n {user_id: $user_id}) DETACH DELETE n", user_id=user_id)
                    summary = res.consume()
                    deleted_count = summary.counters.nodes_deleted
                    logger.info(f"Deleted {deleted_count} nodes in Neo4j for user {user_id}.")
            except Exception as e:
                logger.error(f"Error deleting Neo4j nodes for user {user_id}: {e}")
        return deleted_count

    def reset_graph(self) -> GraphResetResponse:
        driver = self.get_driver()

        mock_nodes_cnt = len(self._mock_nodes) + len(self._mock_chunks) + len(self._mock_docs)
        mock_rels_cnt = len(self._mock_edges)
        mock_docs_cnt = len(self._mock_docs)

        self._mock_nodes.clear()
        self._mock_edges.clear()
        self._mock_docs.clear()
        self._mock_chunks.clear()
        
        self._save_mock_graph()

        deleted_nodes = mock_nodes_cnt
        deleted_rels = mock_rels_cnt

        if driver:
            try:
                with driver.session() as session:
                    res_n = session.run("MATCH (n) DETACH DELETE n")
                    summary = res_n.consume()
                    deleted_nodes = summary.counters.nodes_deleted
                    deleted_rels = summary.counters.relationships_deleted
                    logger.info(f"Neo4j graph reset completed: {deleted_nodes} nodes and {deleted_rels} relationships deleted.")
            except Exception as e:
                logger.error(f"Error resetting Neo4j graph: {e}")

        return GraphResetResponse(
            status="success",
            message="Neo4j graph database wiped clean.",
            deleted_nodes=deleted_nodes,
            deleted_relationships=deleted_rels,
            deleted_documents=mock_docs_cnt
        )

    def close(self):
        if self._driver:
            self._driver.close()


neo4j_service = Neo4jService()
