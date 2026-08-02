import sys
import os

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "..", "Downloads", "ComplianceGraphRAG", "ComplianceGraphRAG", "ComplianceGraphRAG", "backend")))

from app.core.config import settings
from app.services.qdrant_service import qdrant_service
from app.services.qa_engine import qa_engine
from app.models.schema import Citation

def test_integration():
    print(f"Loaded Settings:")
    print(f"  OPENAI_BASE_URL: {settings.OPENAI_BASE_URL}")
    print(f"  EMBEDDING_MODEL: {settings.EMBEDDING_MODEL}")
    print(f"  EMBEDDING_DIM: {settings.EMBEDDING_DIM}")
    print(f"  LLM_MODEL: {settings.LLM_MODEL}")
    
    print("\n1. Testing embedding generation via qdrant_service...")
    emb = qdrant_service.generate_embedding("Test content")
    print(f"Success! Vector length: {len(emb)}")
    
    print("\n2. Testing QA synthesis via qa_engine...")
    ans, conf = qa_engine._generate_answer(
        query="Explain data minimization.",
        framework="GDPR",
        citations=[Citation(document_id="d1", filename="policy.txt", chunk_id="c1", snippet="Minimization is keeping data limited to necessary goals.", relevance_score=0.95)],
        reasoning_paths=[]
    )
    print("Success! Response:")
    print(f"  Confidence: {conf}")
    print(f"  Answer: {ans}")

if __name__ == "__main__":
    test_integration()
