from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, require_admin
from app.schemas.profile import ProfileResponse
from app.services import profile_service

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get(
    "/users",
    response_model=list[ProfileResponse],
    summary="List registered profiles (Admin only)",
)
def list_registered_users(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[ProfileResponse]:
    """Administrative endpoint verifying strict role-based access control."""
    return profile_service.list_all_profiles(db, limit=limit, offset=offset)
