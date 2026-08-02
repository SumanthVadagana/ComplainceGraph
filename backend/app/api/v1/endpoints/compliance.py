from typing import List
from fastapi import APIRouter, Depends
from app.models.schema import ComplianceCheckResult, QARequest, QAResponse
from app.services.compliance import compliance_service
from app.services.qa_engine import qa_engine
from app.api.v1.endpoints.auth import get_current_user, UserProfile

router = APIRouter()


@router.post("/ask", response_model=QAResponse, tags=["Compliance", "Question Answering"])
async def ask_compliance_question(
    request: QARequest,
    current_user: UserProfile = Depends(get_current_user)
):
    """
    Compliance Question Answering Endpoint with Hybrid Retrieval scoped to the authenticated user.
    """
    return await qa_engine.answer_question(request, user_id=current_user.id)


@router.get("/status", response_model=List[ComplianceCheckResult], tags=["Compliance"])
async def get_compliance_status(current_user: UserProfile = Depends(get_current_user)):
    """
    Retrieves compliance overview checklist status. Requires authentication.
    """
    return await compliance_service.get_overview()
