from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


class HealthCheck(BaseModel):
    status: str = Field(..., example="healthy")
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    version: str = Field(..., example="1.0.0")
    database_connected: bool = False


class ComplianceQueryRequest(BaseModel):
    query: str = Field(..., description="Compliance query or requirement text", example="What are the GDPR data retention requirements for customer logs?")
    framework: Optional[str] = Field(None, description="Regulatory framework (e.g. GDPR, HIPAA, SOC2, ISO27001)", example="GDPR")
    top_k: int = Field(5, ge=1, le=20, description="Number of top compliance graph nodes to retrieve")


class GraphNode(BaseModel):
    id: str
    label: str
    category: str
    properties: Dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    source: str
    target: str
    relationship: str
    weight: Optional[float] = 1.0


class GraphRAGResponse(BaseModel):
    query: str
    framework: Optional[str]
    answer: str
    confidence_score: float
    nodes: List[GraphNode] = Field(default_factory=list)
    edges: List[GraphEdge] = Field(default_factory=list)
    sources: List[str] = Field(default_factory=list)


class ComplianceCheckResult(BaseModel):
    requirement_id: str
    title: str
    status: str  # "COMPLIANT", "NON_COMPLIANT", "NEEDS_REVIEW"
    risk_level: str  # "LOW", "MEDIUM", "HIGH", "CRITICAL"
    summary: str
    recommendation: Optional[str] = None


# Document Management Models
class DocumentUploadResponse(BaseModel):
    document_id: str
    filename: str
    file_type: str
    file_size: int
    status: str = "UPLOADED"
    created_at: str
    message: str = "Document uploaded successfully."


class DocumentProcessResponse(BaseModel):
    document_id: str
    filename: str
    status: str = "PROCESSED"
    chunks_processed: int
    entities_extracted: int
    relationships_extracted: int
    processing_time_sec: float
    message: str = "Document processed successfully."


class DocumentInfo(BaseModel):
    id: str
    filename: str
    file_type: str
    file_size: int
    file_path: str
    status: str
    chunks_count: int = 0
    entities_count: int = 0
    relationships_count: int = 0
    created_at: str


# Extraction Models
class ExtractedEntity(BaseModel):
    id: str
    name: str
    category: str  # e.g., Regulation, Policy, Asset, Requirement, Control, Process, Organization, Risk
    properties: Dict[str, Any] = Field(default_factory=dict)
    evidence_chunk_id: Optional[str] = None
    evidence_quote: Optional[str] = None


class ExtractedRelationship(BaseModel):
    source_id: str
    target_id: str
    relationship_type: str  # e.g., GOVERNED_BY, REQUIRES, IMPLEMENTS, AUDITS, APPLIES_TO, VIOLATES, CONTAINS
    properties: Dict[str, Any] = Field(default_factory=dict)
    evidence_chunk_id: Optional[str] = None
    evidence_quote: Optional[str] = None


class ExtractionResult(BaseModel):
    entities: List[ExtractedEntity] = Field(default_factory=list)
    relationships: List[ExtractedRelationship] = Field(default_factory=list)


# Graph Statistics & Admin Models
class GraphStatsResponse(BaseModel):
    total_documents: int
    total_chunks: int
    total_entities: int
    total_relationships: int
    entities_by_category: Dict[str, int] = Field(default_factory=dict)
    relationships_by_type: Dict[str, int] = Field(default_factory=dict)
    total_vector_points: int = 0
    neo4j_connected: bool = False
    qdrant_connected: bool = False


class GraphResetResponse(BaseModel):
    status: str = "success"
    message: str = "Graph database and vector collection reset successfully."
    deleted_nodes: int = 0
    deleted_relationships: int = 0
    deleted_documents: int = 0


# Question Answering (QA) Models
class QARequest(BaseModel):
    query: str = Field(..., description="User question or compliance requirement query", example="What are the encryption requirements for user audit logs under GDPR and SOC2?")
    framework: Optional[str] = Field(None, description="Regulatory framework filter (e.g., GDPR, SOC2, HIPAA, ISO27001)", example="GDPR")
    top_k: int = Field(5, ge=1, le=20, description="Top evidence chunks and graph paths to retrieve")
    strict_firewall: bool = Field(True, description="Enable Hallucination Firewall claim verification")


class Citation(BaseModel):
    document_id: str
    filename: str
    chunk_id: str
    snippet: str
    page_or_source: Optional[str] = None
    relevance_score: float = 1.0


class ReasoningPath(BaseModel):
    source_entity: str
    source_category: str
    relationship: str
    target_entity: str
    target_category: str
    evidence_quote: Optional[str] = None


class QAResponse(BaseModel):
    query: str
    framework: Optional[str] = None
    answer: str
    confidence_score: float
    citations: List[Citation] = Field(default_factory=list)
    reasoning_path: List[ReasoningPath] = Field(default_factory=list)
    related_entities: List[GraphNode] = Field(default_factory=list)
    firewall_passed: bool = True
    processing_time_sec: float = 0.0
