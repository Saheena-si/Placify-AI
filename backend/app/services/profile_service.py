from typing import Literal

from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser
from app.models.user import Profile
from app.repositories import profile_repository
from app.schemas.profile import ProfileResponse, ProfileUpdateRequest


def _to_response(profile: Profile, role: Literal["student", "admin"]) -> ProfileResponse:
    return ProfileResponse(
        id=profile.id,
        student_code=profile.student_code,
        full_name=profile.full_name,
        email=profile.email,
        phone=profile.phone,
        college=profile.college,
        department=profile.department,
        current_study_year=profile.current_study_year,
        graduation_year=profile.graduation_year,
        avatar_url=profile.avatar_url,
        account_status=profile.account_status,
        role=role,
        created_at=profile.created_at,
        updated_at=profile.updated_at,
    )


def get_or_create_student_profile(
    db: Session,
    current_user: AuthenticatedUser,
) -> ProfileResponse:
    """Return the authenticated student's profile, creating a student baseline if missing."""
    profile = profile_repository.get_profile_by_user_id(db, current_user.user_id)
    if profile is None:
        profile = profile_repository.create_default_profile_and_role(
            db=db,
            user_id=current_user.user_id,
            email=current_user.email,
            phone=current_user.phone,
        )
    role_str = profile_repository.get_role_by_user_id(db, current_user.user_id)
    role: Literal["student", "admin"] = "admin" if role_str == "admin" else "student"
    return _to_response(profile, role)


def update_student_profile(
    db: Session,
    current_user: AuthenticatedUser,
    payload: ProfileUpdateRequest,
) -> ProfileResponse:
    """Update only permitted fields on the authenticated user's own profile."""
    profile = profile_repository.get_profile_by_user_id(db, current_user.user_id)
    if profile is None:
        profile = profile_repository.create_default_profile_and_role(
            db=db,
            user_id=current_user.user_id,
            email=current_user.email,
            phone=current_user.phone,
        )

    updates = payload.model_dump(exclude_unset=True)
    updated_profile = profile_repository.update_profile_fields(db, profile, updates)
    role_str = profile_repository.get_role_by_user_id(db, current_user.user_id)
    role: Literal["student", "admin"] = "admin" if role_str == "admin" else "student"
    return _to_response(updated_profile, role)


def list_all_profiles(
    db: Session, limit: int = 50, offset: int = 0
) -> list[ProfileResponse]:
    """Return all user profiles for administrative inspection."""
    rows = profile_repository.list_profiles_with_roles(db, limit=limit, offset=offset)
    return [
        _to_response(profile, "admin" if role == "admin" else "student")
        for profile, role in rows
    ]
