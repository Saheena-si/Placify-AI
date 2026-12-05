from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.dashboard import (
    DashboardActivityResponse,
    DashboardOverviewResponse,
    LearningProgressResponse,
    LogStudySessionRequest,
    RecentActivitiesResponse,
    RecommendationsResponse,
    StudySessionResponse,
)
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/overview", response_model=DashboardOverviewResponse)
def get_overview(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardOverviewResponse:
    """Return personalized dashboard statistics for the authenticated student."""
    return dashboard_service.get_dashboard_overview(db, current_user)


@router.get("/activity", response_model=DashboardActivityResponse)
def get_activity(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardActivityResponse:
    """Return weekly study activity chart data for the authenticated student."""
    return dashboard_service.get_dashboard_activity(db, current_user)


@router.get("/recent-activities", response_model=RecentActivitiesResponse)
def get_recent_activities(
    limit: int = Query(default=12, ge=1, le=50),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecentActivitiesResponse:
    """Return timestamped recent learning activities for the authenticated student."""
    return dashboard_service.get_recent_activities(db, current_user, limit=limit)


@router.get("/learning-progress", response_model=LearningProgressResponse)
def get_learning_progress(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LearningProgressResponse:
    """Return continue-learning and enrolled-course progress records."""
    return dashboard_service.get_learning_progress(db, current_user)


@router.get("/recommendations", response_model=RecommendationsResponse)
def get_recommendations(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecommendationsResponse:
    """Return personalized AI/learning recommendations."""
    return dashboard_service.get_recommendations(db, current_user)


@router.post(
    "/study-sessions",
    response_model=StudySessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_study_session(
    payload: LogStudySessionRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionResponse:
    """Log a verified study session for the authenticated student."""
    return dashboard_service.log_study_session(db, current_user, payload)
