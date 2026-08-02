from typing import List
from app.models.schema import ComplianceCheckResult


class ComplianceService:
    def __init__(self):
        pass

    async def get_overview(self) -> List[ComplianceCheckResult]:
        return [
            ComplianceCheckResult(
                requirement_id="GDPR-RET-01",
                title="Data Retention & Minimization",
                status="COMPLIANT",
                risk_level="LOW",
                summary="Automated data purging enabled across all database stores.",
                recommendation="Maintain quarterly audit schedules."
            ),
            ComplianceCheckResult(
                requirement_id="SOC2-ACC-03",
                title="Multi-Factor Authentication Enforced",
                status="COMPLIANT",
                risk_level="LOW",
                summary="100% of admin accounts utilize TOTP hardware tokens or webauthn.",
                recommendation="Enforce MFA on developer staging instances."
            ),
            ComplianceCheckResult(
                requirement_id="HIPAA-ENC-02",
                title="Data at Rest Encryption",
                status="NEEDS_REVIEW",
                risk_level="MEDIUM",
                summary="S3 backup buckets audited; 1 bucket pending AWS KMS key rotation.",
                recommendation="Rotate KMS key for backup-s3-prod-east by EOD."
            )
        ]


compliance_service = ComplianceService()
