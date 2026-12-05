from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.dsa_placement import (
    DSAProblemResponse,
    DSAStatsResponse,
    UpdateDSAProgressRequest,
)
from app.services import dsa_placement_service

router = APIRouter(prefix="/dsa", tags=["DSA Practice"])


@router.get("/problems", response_model=list[DSAProblemResponse])
def list_problems(
    topic: str | None = Query(default=None),
    difficulty: str | None = Query(default=None),
    bookmarked_only: bool = Query(default=False),
    revision_only: bool = Query(default=False),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DSAProblemResponse]:
    """List DSA problems paired with the authenticated student's progress."""
    return dsa_placement_service.list_dsa_problems(
        db=db,
        current_user=current_user,
        topic=topic,
        difficulty=difficulty,
        bookmarked_only=bookmarked_only,
        revision_only=revision_only,
    )


@router.get("/stats", response_model=DSAStatsResponse)
def read_dsa_stats(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DSAStatsResponse:
    """Return DSA solving progress across topics and difficulty levels."""
    return dsa_placement_service.get_dsa_stats(db, current_user.user_id)


@router.patch("/problems/{problem_id}/progress", response_model=DSAProblemResponse)
def update_problem_progress(
    problem_id: UUID,
    payload: UpdateDSAProgressRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DSAProblemResponse:
    """Save solved status, bookmark, revision flag, notes, or code draft."""
    return dsa_placement_service.update_dsa_progress(db, current_user, problem_id, payload)
