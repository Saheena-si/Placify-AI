from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.certificate import (
    CertificateEligibilityItem,
    CertificateResponse,
    GenerateCertificateRequest,
    PublicCertificateVerificationResponse,
)
from app.services import certificate_service

router = APIRouter(prefix="/certificates", tags=["Certificates"])


@router.get("", response_model=list[CertificateResponse])
def list_my_certificates(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> list[CertificateResponse]:
    """List certificates earned by the authenticated student."""
    return certificate_service.list_my_certificates(db, current_user, settings)


@router.get("/eligibility", response_model=list[CertificateEligibilityItem])
def check_certificate_eligibility(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CertificateEligibilityItem]:
    """Evaluate verified certificate eligibility across enrolled courses."""
    return certificate_service.list_eligibility(db, current_user)


@router.post(
    "/generate",
    response_model=CertificateResponse,
    status_code=status.HTTP_201_CREATED,
)
def generate_course_certificate(
    payload: GenerateCertificateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> CertificateResponse:
    """Issue a completion certificate only after backend requirements are verified."""
    return certificate_service.generate_certificate(db, current_user, payload.course_id, settings)


@router.get(
    "/verify/{verification_code}",
    response_model=PublicCertificateVerificationResponse,
)
def verify_certificate_public(
    verification_code: str,
    db: Session = Depends(get_db),
) -> PublicCertificateVerificationResponse:
    """Public verification endpoint returning minimal certificate details."""
    return certificate_service.verify_certificate_public(db, verification_code)


@router.get("/{certificate_id}", response_model=CertificateResponse)
def read_certificate_detail(
    certificate_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> CertificateResponse:
    """Fetch a certificate owned by the student (or admin)."""
    return certificate_service.get_certificate_detail(db, current_user, certificate_id, settings)


@router.get("/{certificate_id}/pdf")
def download_certificate_pdf(
    certificate_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Response:
    """Download the ReportLab-generated A4 landscape PDF certificate."""
    pdf_bytes, filename = certificate_service.download_certificate_pdf(
        db, current_user, certificate_id, settings
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
