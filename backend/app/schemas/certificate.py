from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class GenerateCertificateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    course_id: UUID


class CertificateEligibilityItem(BaseModel):
    course_id: UUID
    course_title: str
    lesson_progress_pct: float
    required_lesson_pct: int
    lessons_met: bool
    mandatory_assignments_total: int
    mandatory_assignments_approved: int
    assignments_met: bool
    final_quiz_best_score: float | None = None
    required_quiz_pct: int
    quiz_met: bool
    eligible: bool
    already_issued: bool
    certificate_id: UUID | None = None
    certificate_code: str | None = None
    missing_reasons: list[str]


class CertificateResponse(BaseModel):
    id: UUID
    certificate_code: str
    student_id: UUID
    course_id: UUID
    student_name: str
    course_title: str
    completion_date: datetime
    issued_at: datetime
    status: str
    revoked_reason: str | None = None
    verification_url: str


class PublicCertificateVerificationResponse(BaseModel):
    certificate_code: str
    status: str
    student_name: str
    course_title: str
    completion_date: datetime
    issued_at: datetime
    issuing_organization: str
    revoked_reason: str | None = None
    credential_notice: str
