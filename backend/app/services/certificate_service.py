from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.certificates.pdf_generator import generate_certificate_pdf
from app.core.config import Settings
from app.core.security import AuthenticatedUser
from app.models.certificate import Certificate
from app.repositories import (
    assessment_repository,
    certificate_repository,
    course_repository,
    dashboard_repository,
)
from app.schemas.certificate import (
    CertificateEligibilityItem,
    CertificateResponse,
    PublicCertificateVerificationResponse,
)
from app.services import profile_service


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _verify_url(settings: Settings, certificate_code: str) -> str:
    base = (settings.certificate_base_verify_url or "http://localhost:5173/verify").rstrip("/")
    return f"{base}/{certificate_code}"


def _to_response(cert: Certificate, settings: Settings) -> CertificateResponse:
    return CertificateResponse(
        id=cert.id,
        certificate_code=cert.certificate_code,
        student_id=cert.student_id,
        course_id=cert.course_id,
        student_name=cert.student_name,
        course_title=cert.course_title,
        completion_date=cert.completion_date,
        issued_at=cert.issued_at,
        status=cert.status,
        revoked_reason=cert.revoked_reason,
        verification_url=_verify_url(settings, cert.certificate_code),
    )


def evaluate_course_eligibility(
    db: Session, student_id: UUID, course
) -> CertificateEligibilityItem:
    _, _, lesson_pct, _ = course_repository.calculate_course_progress(
        db, student_id, course.id
    )
    lessons_met = lesson_pct >= float(course.certificate_min_lesson_pct)

    assignments = assessment_repository.list_assignments_for_course(db, course.id)
    mandatory_assignments = [a for a in assignments if a.is_mandatory]
    approved_count = 0
    for a in mandatory_assignments:
        subs = assessment_repository.list_submissions_for_student(
            db, student_id, assignment_id=a.id
        )
        if any(s.status == "approved" for s in subs):
            approved_count += 1
    assignments_met = approved_count == len(mandatory_assignments)

    quizzes = assessment_repository.list_quizzes_for_course(db, course.id)
    final_quizzes = [q for q in quizzes if q.is_final_assessment]
    best_final_score: float | None = None
    quiz_met = True
    if final_quizzes:
        scores: list[float] = []
        for q in final_quizzes:
            attempts = assessment_repository.list_attempts_for_student(
                db, student_id, quiz_id=q.id
            )
            submitted = [at for at in attempts if at.status == "submitted"]
            q_best = max((float(at.score_percentage) for at in submitted), default=None)
            if q_best is None or q_best < float(course.certificate_min_quiz_pct):
                quiz_met = False
            if q_best is not None:
                scores.append(q_best)
        best_final_score = min(scores) if scores else None

    missing: list[str] = []
    if not lessons_met:
        missing.append(
            f"Complete at least {course.certificate_min_lesson_pct}% of required lessons (currently {lesson_pct}%)"
        )
    if not assignments_met:
        missing.append(
            f"All {len(mandatory_assignments)} mandatory assignment(s) must be approved (currently {approved_count})"
        )
    if not quiz_met:
        missing.append(
            f"Score at least {course.certificate_min_quiz_pct}% in the final assessment"
        )

    existing = certificate_repository.get_certificate_by_student_and_course(
        db, student_id, course.id
    )
    eligible = lessons_met and assignments_met and quiz_met

    return CertificateEligibilityItem(
        course_id=course.id,
        course_title=course.title,
        lesson_progress_pct=lesson_pct,
        required_lesson_pct=course.certificate_min_lesson_pct,
        lessons_met=lessons_met,
        mandatory_assignments_total=len(mandatory_assignments),
        mandatory_assignments_approved=approved_count,
        assignments_met=assignments_met,
        final_quiz_best_score=best_final_score,
        required_quiz_pct=course.certificate_min_quiz_pct,
        quiz_met=quiz_met,
        eligible=eligible,
        already_issued=existing is not None,
        certificate_id=existing.id if existing else None,
        certificate_code=existing.certificate_code if existing else None,
        missing_reasons=missing,
    )


def list_eligibility(
    db: Session, current_user: AuthenticatedUser
) -> list[CertificateEligibilityItem]:
    enrollments = course_repository.list_enrollments_for_student(db, current_user.user_id)
    items: list[CertificateEligibilityItem] = []
    for enr in enrollments:
        course = course_repository.get_course_by_id(db, enr.course_id)
        if course is None:
            continue
        items.append(evaluate_course_eligibility(db, current_user.user_id, course))
    return items


def list_my_certificates(
    db: Session, current_user: AuthenticatedUser, settings: Settings
) -> list[CertificateResponse]:
    certs = certificate_repository.list_certificates_for_student(db, current_user.user_id)
    return [_to_response(c, settings) for c in certs]


def generate_certificate(
    db: Session,
    current_user: AuthenticatedUser,
    course_id: UUID,
    settings: Settings,
) -> CertificateResponse:
    profile = profile_service.get_or_create_student_profile(db, current_user)
    course = course_repository.get_course_by_id(db, course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found.")

    enr = course_repository.get_enrollment(db, current_user.user_id, course.id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must enroll in and complete the course before earning a certificate.",
        )

    existing = certificate_repository.get_certificate_by_student_and_course(
        db, current_user.user_id, course.id
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Certificate has already been issued for this course.",
        )

    eligibility = evaluate_course_eligibility(db, current_user.user_id, course)
    if not eligibility.eligible:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Course completion requirements not satisfied: "
            + "; ".join(eligibility.missing_reasons),
        )

    now = _utcnow()
    code = f"PLAC-CERT-{now.year}-{uuid4().hex[:8].upper()}"
    cert = Certificate(
        certificate_code=code,
        student_id=current_user.user_id,
        course_id=course.id,
        student_name=profile.full_name,
        course_title=course.title,
        completion_date=enr.completed_at or now,
        issued_at=now,
        status="active",
    )
    db.add(cert)
    db.flush()

    certificate_repository.add_audit_log(
        db=db,
        certificate_id=cert.id,
        actor_id=current_user.user_id,
        action="issued",
        details=f"Issued for course {course.slug}",
        commit=False,
    )
    dashboard_repository.record_student_activity(
        db=db,
        student_id=current_user.user_id,
        activity_type="study_session",
        title=f"Earned certificate: {course.title}",
        description=f"Certificate ID: {code}",
        entity_type="certificate",
        entity_id=cert.id,
        commit=False,
    )
    db.commit()
    db.refresh(cert)
    return _to_response(cert, settings)


def get_certificate_detail(
    db: Session,
    current_user: AuthenticatedUser,
    certificate_id: UUID,
    settings: Settings,
) -> CertificateResponse:
    cert = certificate_repository.get_certificate_by_id(db, certificate_id)
    if cert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found.")
    if cert.student_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this certificate.",
        )
    return _to_response(cert, settings)


def download_certificate_pdf(
    db: Session,
    current_user: AuthenticatedUser,
    certificate_id: UUID,
    settings: Settings,
) -> tuple[bytes, str]:
    cert = certificate_repository.get_certificate_by_id(db, certificate_id)
    if cert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found.")
    if cert.student_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to download this certificate.",
        )
    if cert.status == "revoked":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Revoked certificates cannot be downloaded.",
        )

    pdf_bytes = generate_certificate_pdf(
        student_name=cert.student_name,
        course_title=cert.course_title,
        completion_date=cert.completion_date,
        certificate_code=cert.certificate_code,
        verification_url=_verify_url(settings, cert.certificate_code),
    )
    certificate_repository.add_audit_log(
        db=db,
        certificate_id=cert.id,
        actor_id=current_user.user_id,
        action="downloaded",
        details="PDF certificate downloaded",
        commit=True,
    )
    return pdf_bytes, f"placify-certificate-{cert.certificate_code}.pdf"


def verify_certificate_public(
    db: Session, verification_code: str
) -> PublicCertificateVerificationResponse:
    cert = certificate_repository.get_certificate_by_code(db, verification_code)
    if cert is None:
        try:
            cert_uuid = UUID(verification_code)
            cert = certificate_repository.get_certificate_by_id(db, cert_uuid)
        except ValueError:
            cert = None

    if cert is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No certificate found with that verification ID.",
        )

    return PublicCertificateVerificationResponse(
        certificate_code=cert.certificate_code,
        status=cert.status,
        student_name=cert.student_name,
        course_title=cert.course_title,
        completion_date=cert.completion_date,
        issued_at=cert.issued_at,
        issuing_organization="Placify AI",
        revoked_reason=cert.revoked_reason if cert.status == "revoked" else None,
        credential_notice=(
            "Placify AI platform-issued course completion certificate. "
            "Not a government or university-accredited credential."
        ),
    )
