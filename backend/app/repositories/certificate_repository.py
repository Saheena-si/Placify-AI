from uuid import UUID

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.models.certificate import Certificate, CertificateAuditLog


def list_certificates_for_student(db: Session, student_id: UUID) -> list[Certificate]:
    return list(
        db.scalars(
            select(Certificate)
            .where(Certificate.student_id == student_id)
            .order_by(desc(Certificate.issued_at))
        ).all()
    )


def count_active_certificates_for_student(db: Session, student_id: UUID) -> int:
    count = (
        db.scalar(
            select(func.count(Certificate.id)).where(
                Certificate.student_id == student_id,
                Certificate.status == "active",
            )
        )
        or 0
    )
    return int(count)


def get_certificate_by_id(db: Session, certificate_id: UUID) -> Certificate | None:
    return db.scalar(select(Certificate).where(Certificate.id == certificate_id))


def get_certificate_by_student_and_course(
    db: Session, student_id: UUID, course_id: UUID
) -> Certificate | None:
    return db.scalar(
        select(Certificate).where(
            Certificate.student_id == student_id,
            Certificate.course_id == course_id,
        )
    )


def get_certificate_by_code(db: Session, code: str) -> Certificate | None:
    return db.scalar(
        select(Certificate).where(Certificate.certificate_code == code.strip())
    )


def add_audit_log(
    db: Session,
    certificate_id: UUID,
    actor_id: UUID | None,
    action: str,
    details: str | None = None,
    commit: bool = True,
) -> CertificateAuditLog:
    entry = CertificateAuditLog(
        certificate_id=certificate_id,
        actor_id=actor_id,
        action=action,
        details=details,
    )
    db.add(entry)
    if commit:
        db.commit()
        db.refresh(entry)
    return entry
