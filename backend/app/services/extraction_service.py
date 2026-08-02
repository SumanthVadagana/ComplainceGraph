import os
import json
import re
import logging
from typing import List, Dict, Any, Optional
from app.core.config import settings
from app.models.schema import ExtractedEntity, ExtractedRelationship, ExtractionResult
from app.services.document_processor import DocumentChunk

logger = logging.getLogger("compliance_rag.extraction_service")


class ExtractionService:
    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.model = settings.LLM_MODEL or "gpt-4o-mini"

    def extract_from_chunks(self, chunks: List[DocumentChunk]) -> ExtractionResult:
        """
        Extracts entities, relationships, and evidence quotes from document chunks.
        """
        all_entities: Dict[str, ExtractedEntity] = {}
        all_relationships: List[ExtractedRelationship] = []

        for chunk in chunks:
            result = self._extract_from_single_chunk(chunk)
            
            # Merge entities (de-duplicate by ID)
            for entity in result.entities:
                if entity.id in all_entities:
                    # Update properties or merge evidence if not present
                    if not all_entities[entity.id].evidence_quote and entity.evidence_quote:
                        all_entities[entity.id].evidence_quote = entity.evidence_quote
                        all_entities[entity.id].evidence_chunk_id = entity.evidence_chunk_id
                else:
                    all_entities[entity.id] = entity

            # Append relationships
            for rel in result.relationships:
                all_relationships.append(rel)

        return ExtractionResult(
            entities=list(all_entities.values()),
            relationships=all_relationships
        )

    def _extract_from_single_chunk(self, chunk: DocumentChunk) -> ExtractionResult:
        has_keys = (
            settings.OPENAI_API_KEY or
            settings.GEMINI_API_KEY_1 or
            settings.GEMINI_API_KEY_2 or
            settings.GEMINI_API_KEY_3
        )
        if has_keys:
            try:
                return self._extract_via_openai(chunk)
            except Exception as e:
                logger.warning(f"OpenAI LLM extraction failed for chunk {chunk.chunk_id}: {e}. Using fallback extractor.")

        return self._extract_via_heuristic(chunk)

    def _extract_via_openai(self, chunk: DocumentChunk) -> ExtractionResult:
        prompt = f"""
Analyze the following compliance document text chunk and extract structured Entities, Relationships, and Evidence.

Category choices for Entity: Regulation, Policy, Asset, Requirement, Control, Process, Organization, Risk, Role.
Relationship choices: GOVERNED_BY, REQUIRES, IMPLEMENTS, AUDITS, APPLIES_TO, DECLARES, CONTAINS, VIOLATES, RELATED_TO.

Return ONLY a JSON object with this exact structure:
{{
  "entities": [
    {{
      "id": "unique-sanitized-slug",
      "name": "Display Name",
      "category": "Policy",
      "properties": {{"description": "..."}},
      "evidence_quote": "exact sentence quote from text"
    }}
  ],
  "relationships": [
    {{
      "source_id": "entity-id-1",
      "target_id": "entity-id-2",
      "relationship_type": "GOVERNED_BY",
      "properties": {{"description": "..."}},
      "evidence_quote": "exact sentence quote from text"
    }}
  ]
}}

TEXT CHUNK:
{chunk.text}
"""
        from app.services.llm_service import call_gemini_with_fallback

        def _call_completions(client):
            return client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are an expert Compliance & Regulatory Knowledge Graph AI extractor."},
                    {"role": "user", "content": prompt}
                ],
                response_format={"type": "json_object"},
                temperature=0.1,
            )

        response = call_gemini_with_fallback(_call_completions)
        content = response.choices[0].message.content
        data = json.loads(content or "{}")

        entities = []
        for e in data.get("entities", []):
            ent_id = self._sanitize_id(e.get("id") or e.get("name") or "ent")
            entities.append(ExtractedEntity(
                id=ent_id,
                name=e.get("name", ent_id),
                category=e.get("category", "Requirement"),
                properties=e.get("properties", {}),
                evidence_chunk_id=chunk.chunk_id,
                evidence_quote=e.get("evidence_quote", chunk.text[:150])
            ))

        relationships = []
        for r in data.get("relationships", []):
            src_id = self._sanitize_id(r.get("source_id"))
            tgt_id = self._sanitize_id(r.get("target_id"))
            if src_id and tgt_id:
                relationships.append(ExtractedRelationship(
                    source_id=src_id,
                    target_id=tgt_id,
                    relationship_type=r.get("relationship_type", "RELATED_TO"),
                    properties=r.get("properties", {}),
                    evidence_chunk_id=chunk.chunk_id,
                    evidence_quote=r.get("evidence_quote", chunk.text[:150])
                ))

        return ExtractionResult(entities=entities, relationships=relationships)

    def _extract_via_heuristic(self, chunk: DocumentChunk) -> ExtractionResult:
        """
        Rule-based compliance entity & relationship extraction fallback.
        """
        text = chunk.text
        entities: List[ExtractedEntity] = []
        relationships: List[ExtractedRelationship] = []

        # Regular expression patterns for compliance domain
        patterns = [
            (r"(GDPR|HIPAA|SOC2|ISO\s?27001|PCI-DSS|CCPA|NIST|FERPA)", "Regulation"),
            (r"(Article\s\d+|Section\s\d+(\.\d+)?|Clause\s\d+(\.\d+)?)", "Requirement"),
            (r"([A-Z][a-zA-Z0-9_\-\s]{3,30}\s(Policy|Procedure|Standard|Guideline|Framework))", "Policy"),
            (r"(Encryption|Access Control|Multi-Factor Authentication|Backup|Audit Log|Firewall|SSO|TLS|AES-256)", "Control"),
            (r"(Database|Server|Cloud Container|Audit Log DB|User Data|PII|Customer Records|S3 Bucket)", "Asset"),
            (r"(Data Protection Officer|Compliance Officer|Security Admin|Auditor|System Admin)", "Role"),
        ]

        found_entities = {}

        for pattern, category in patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for m in matches:
                raw_name = m.group(0).strip()
                ent_id = self._sanitize_id(raw_name)
                if ent_id not in found_entities and len(raw_name) >= 3:
                    ent = ExtractedEntity(
                        id=ent_id,
                        name=raw_name,
                        category=category,
                        properties={"extracted_via": "heuristic_rule", "context": text[max(0, m.start()-30):min(len(text), m.end()+30)]},
                        evidence_chunk_id=chunk.chunk_id,
                        evidence_quote=text[max(0, m.start()-40):min(len(text), m.end()+60)]
                    )
                    found_entities[ent_id] = ent
                    entities.append(ent)

        # Fallback default entity if none extracted
        if not entities:
            first_line = text.split("\n")[0][:50].strip() or "Compliance Document Section"
            ent_id = self._sanitize_id(first_line)
            ent = ExtractedEntity(
                id=f"doc-section-{chunk.chunk_id}",
                name=first_line,
                category="Requirement",
                properties={"doc_id": chunk.doc_id, "chunk_index": chunk.chunk_index},
                evidence_chunk_id=chunk.chunk_id,
                evidence_quote=text[:150]
            )
            entities.append(ent)

        # Link consecutive extracted entities with relationships
        for i in range(len(entities) - 1):
            src = entities[i]
            tgt = entities[i + 1]
            rel_type = "GOVERNED_BY" if tgt.category in ["Regulation", "Policy"] else "APPLIES_TO"
            relationships.append(ExtractedRelationship(
                source_id=src.id,
                target_id=tgt.id,
                relationship_type=rel_type,
                properties={"confidence": 0.85},
                evidence_chunk_id=chunk.chunk_id,
                evidence_quote=src.evidence_quote or text[:150]
            ))

        return ExtractionResult(entities=entities, relationships=relationships)

    def _sanitize_id(self, raw_id: Optional[str]) -> str:
        if not raw_id:
            return "entity_" + os.urandom(4).hex()
        clean = re.sub(r"[^a-zA-Z0-9_\-]", "_", raw_id).strip("_").lower()
        return clean or "entity_" + os.urandom(4).hex()


extraction_service = ExtractionService()
