import re
import time
import json
import logging
from typing import List, Dict, Any, Tuple, Optional
from app.core.config import settings
from app.models.schema import (
    QARequest,
    QAResponse,
    Citation,
    ReasoningPath,
    GraphNode
)
from app.services.qdrant_service import qdrant_service
from app.services.neo4j_service import neo4j_service
from app.db.database import get_document_by_id

logger = logging.getLogger("compliance_rag.qa_engine")


class QAEngine:
    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.model = settings.LLM_MODEL or "gpt-4o-mini"

    async def answer_question(self, request: QARequest, user_id: Optional[str] = None) -> QAResponse:
        """
        Executes the complete 4-stage Question Answering workflow:
        1. Hybrid Retrieval (Qdrant Vectors + Neo4j Graph Traversal) scoped by user_id
        2. Evidence Ranking
        3. Answer Generation with Context Grounding
        4. Hallucination Firewall Verification
        """
        start_time = time.time()
        query = request.query
        framework = request.framework
        top_k = request.top_k

        # -------------------------------------------------------------
        # Stage 1: Hybrid Retrieval (Vector + Graph) Scoped by user_id
        # -------------------------------------------------------------
        vector_results = qdrant_service.search_chunks(query, user_id=user_id, top_k=top_k)

        query_tokens = [t.lower() for t in re.findall(r"\w+", query) if len(t) > 2]
        graph_results = neo4j_service.traverse_graph_for_query(query_tokens, user_id=user_id, top_k=top_k)

        reasoning_paths: List[ReasoningPath] = graph_results.get("reasoning_paths", [])
        related_entities: List[GraphNode] = graph_results.get("related_entities", [])

        # -------------------------------------------------------------
        # Stage 2: Evidence Ranking & Citation Building
        # -------------------------------------------------------------
        citations: List[Citation] = []
        seen_chunks = set()

        for idx, item in enumerate(vector_results):
            chunk_id = item.get("chunk_id", f"chk_{idx}")
            if chunk_id in seen_chunks:
                continue
            seen_chunks.add(chunk_id)

            doc_id = item.get("doc_id", "doc_unknown")
            text = item.get("text", "")
            meta = item.get("metadata", {})

            doc_record = get_document_by_id(doc_id, user_id=user_id)
            filename = doc_record["filename"] if doc_record else meta.get("filename", "compliance_doc")
            page_source = meta.get("source") or f"Page {meta.get('page_number', 1)}"

            overlap = sum(1 for tok in query_tokens if tok in text.lower())
            rel_score = round(min(1.0, 0.5 + (overlap * 0.1) + (0.3 / (idx + 1))), 2)

            citations.append(Citation(
                document_id=doc_id,
                filename=filename,
                chunk_id=chunk_id,
                snippet=text.strip(),
                page_or_source=page_source,
                relevance_score=rel_score
            ))

        citations.sort(key=lambda c: c.relevance_score, reverse=True)

        # -------------------------------------------------------------
        # Stage 3: Answer Generation
        # -------------------------------------------------------------
        answer, raw_confidence = self._generate_answer(query, framework, citations, reasoning_paths)

        # -------------------------------------------------------------
        # Stage 4: Hallucination Firewall Verification
        # -------------------------------------------------------------
        firewall_passed, final_confidence = self._hallucination_firewall(
            query=query,
            answer=answer,
            citations=citations,
            reasoning_paths=reasoning_paths,
            raw_confidence=raw_confidence,
            strict=request.strict_firewall
        )

        elapsed = round(time.time() - start_time, 2)

        return QAResponse(
            query=query,
            framework=framework,
            answer=answer,
            confidence_score=final_confidence,
            citations=citations[:top_k],
            reasoning_path=reasoning_paths[:top_k],
            related_entities=related_entities[:top_k],
            firewall_passed=firewall_passed,
            processing_time_sec=elapsed
        )

    def _generate_answer(
        self,
        query: str,
        framework: Optional[str],
        citations: List[Citation],
        reasoning_paths: List[ReasoningPath]
    ) -> Tuple[str, float]:
        """
        Generates an answer using LLM or structured evidence fallback generator.
        """
        has_keys = (
            settings.OPENAI_API_KEY or
            settings.GEMINI_API_KEY_1 or
            settings.GEMINI_API_KEY_2 or
            settings.GEMINI_API_KEY_3
        )
        if has_keys and citations:
            try:
                context_blocks = []
                for c in citations[:4]:
                    context_blocks.append(f"[{c.filename} | {c.page_or_source}]: {c.snippet}")

                graph_blocks = []
                for r in reasoning_paths[:4]:
                    graph_blocks.append(f"({r.source_entity}: {r.source_category}) -[{r.relationship}]-> ({r.target_entity}: {r.target_category})")

                system_prompt = (
                    "You are a regulatory compliance officer. Answer the user's question accurately using only "
                    "the provided evidence and knowledge graph citations. Cite your sources using the format [filename | source] "
                    "exactly as given in the context. If the context does not contain enough information to answer, state so. "
                    "Do not make up facts or assumptions."
                )

                user_prompt = f"Question: {query}\n\n"
                if framework:
                    user_prompt += f"Regulatory Framework Scope: {framework}\n\n"

                user_prompt += "=== EVIDENCE CITATIONS ===\n" + "\n\n".join(context_blocks) + "\n\n"
                if graph_blocks:
                    user_prompt += "=== COMPLIANCE KNOWLEDGE GRAPH ===\n" + "\n".join(graph_blocks) + "\n\n"

                user_prompt += "Answer: "

                from app.services.llm_service import call_gemini_with_fallback

                def _call_completions(client):
                    return client.chat.completions.create(
                        model=self.model,
                        messages=[
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt}
                        ],
                        temperature=0.0
                    )

                resp = call_gemini_with_fallback(_call_completions)

                ans = resp.choices[0].message.content or ""
                # Evaluate a confidence score based on citations matching
                conf = 0.95 if citations[0].relevance_score > 0.8 else 0.85
                return ans, conf
            except Exception as e:
                logger.error(f"Error generating answer with LLM: {e}")

        # Structured Fallback response
        if citations:
            best = citations[0]
            ans = f"According to evidence from {best.filename} ({best.page_or_source}): {best.snippet}"
            return ans, 0.75

        return "No compliance documentation found to answer this query.", 0.0

    def _hallucination_firewall(
        self,
        query: str,
        answer: str,
        citations: List[Citation],
        reasoning_paths: List[ReasoningPath],
        raw_confidence: float,
        strict: bool = True
    ) -> Tuple[bool, float]:
        """
        Validates generated answer claims against references.
        """
        if not citations:
            return False, 0.0

        # Run regex validation checks for strict mode
        passed = True
        score = raw_confidence

        # Check for citation markers in output
        citations_found = re.findall(r"\[([^\]]+)\]", answer)
        if not citations_found:
            logger.warning("Hallucination Firewall warning: Answer contains no citation anchors.")
            if strict:
                passed = False
                score = max(0.1, score - 0.4)

        # Confirm details from snippets are represented
        for c in citations[:2]:
            words = [w.lower() for w in re.findall(r"\w+", c.snippet) if len(w) > 4]
            match_cnt = sum(1 for w in words if w in answer.lower())
            match_ratio = match_cnt / len(words) if words else 1.0
            if match_ratio < 0.05:  # Less than 5% semantic alignment
                logger.warning(f"Hallucination Firewall warning: Low semantic alignment with citation {c.filename}.")
                if strict:
                    passed = False
                    score = max(0.1, score - 0.2)

        return passed, round(score, 2)


qa_engine = QAEngine()
