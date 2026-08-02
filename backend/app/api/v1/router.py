from fastapi import APIRouter
from app.api.v1.endpoints import health, compliance, graph, auth, documents
from app.models.schema import QARequest, QAResponse
from app.services.qa_engine import qa_engine

api_router = APIRouter()

api_router.include_router(auth.router, tags=["Authentication"])
api_router.include_router(health.router, prefix="", tags=["Health"])
api_router.include_router(documents.router, prefix="/documents", tags=["Documents"])
api_router.include_router(compliance.router, prefix="/compliance", tags=["Compliance"])
api_router.include_router(graph.router, prefix="/graph", tags=["GraphRAG"])


@api_router.post("/ask", response_model=QAResponse, tags=["Question Answering"])
async def ask_question_toplevel(request: QARequest):
    """
    Top-level POST /api/v1/ask endpoint:
    Executes complete Hybrid QA with Evidence Ranking and Hallucination Firewall.
    """
    return await qa_engine.answer_question(request)
