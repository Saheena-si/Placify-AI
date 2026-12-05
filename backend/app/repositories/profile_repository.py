from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import Profile, UserRole


def get_profile_by_user_id(db: Session, user_id: UUID) -> Profile | None:
    """Fetch a profile by its Supabase user UUID."""
    return db.scalar(select(Profile).where(Profile.id == user_id))


def get_role_by_user_id(db: Session, user_id: UUID) -> str:
    """Fetch the authoritative role for a user, defaulting to student."""
    role = db.scalar(select(UserRole.role).where(UserRole.user_id == user_id))
    return "admin" if role == "admin" else "student"


def create_default_profile_and_role(
    db: Session,
    user_id: UUID,
    email: str | None,
    phone: str | None,
    full_name: str = "Student",
) -> Profile:
    """Provision a baseline student profile and student role if not yet created."""
    student_code = f"STU-{user_id.hex[:8].upper()}"
    profile = Profile(
        id=user_id,
        student_code=student_code,
        full_name=full_name.strip() or "Student",
        email=email,
        phone=phone,
        account_status="active",
    )
    db.add(profile)
    db.flush()

    existing_role = db.scalar(select(UserRole).where(UserRole.user_id == user_id))
    if existing_role is None:
        db.add(UserRole(user_id=user_id, role="student"))

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = get_profile_by_user_id(db, user_id)
        if existing is not None:
            return existing
        raise
    db.refresh(profile)
    return profile


def update_profile_fields(
    db: Session,
    profile: Profile,
    updates: dict[str, Any],
) -> Profile:
    """Apply validated permitted updates to an existing student profile."""
    allowed_fields = {
        "full_name",
        "phone",
        "college",
        "department",
        "current_study_year",
        "graduation_year",
        "avatar_url",
    }
    for field, value in updates.items():
        if field in allowed_fields:
            setattr(profile, field, value)

    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


def list_profiles_with_roles(
    db: Session, limit: int = 50, offset: int = 0
) -> list[tuple[Profile, str]]:
    """List profiles paired with their authoritative role for admin views."""
    stmt = (
        select(Profile, UserRole.role)
        .outerjoin(UserRole, UserRole.user_id == Profile.id)
        .order_by(Profile.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    rows = db.execute(stmt).all()
    return [(row[0], "admin" if row[1] == "admin" else "student") for row in rows]
