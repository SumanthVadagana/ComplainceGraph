from fastapi import APIRouter
from app.models.schema import HealthCheck
from app.core.config import settings

router = APIRouter()


@router.get("/health", response_model=HealthCheck, tags=["Health"])
async def health_check():
    return HealthCheck(
        status="healthy",
        version=settings.VERSION,
        database_connected=True
    )
