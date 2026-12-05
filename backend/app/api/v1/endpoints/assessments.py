from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.assessment import (
    AssessmentsOverviewResponse,
    AssignmentSubmissionResponse,
    CourseAssessmentsResponse,
    StartQuizResponse,
    SubmitAssignmentRequest,
    SubmitQuizRequest,
    SubmitQuizResponse,
)
from app.services import assessment_service

router = APIRouter(prefix="/assessments", tags=["Assignments & Quizzes"])


@router.get("/overview", response_model=AssessmentsOverviewResponse)
def read_assessments_overview(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssessmentsOverviewResponse:
    """List assignments, quizzes, and improvement areas across enrolled courses."""
    return assessment_service.get_assessments_overview(db, current_user)


@router.get("/courses/{course_id}", response_model=CourseAssessmentsResponse)
def read_course_assessments(
    course_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CourseAssessmentsResponse:
    """List assignments and quizzes for an enrolled course."""
    return assessment_service.get_course_assessments(db, current_user, course_id)


@router.post(
    "/assignments/{assignment_id}/submit",
    response_model=AssignmentSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_course_assignment(
    assignment_id: UUID,
    payload: SubmitAssignmentRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssignmentSubmissionResponse:
    """Submit code, text, or a GitHub URL for an assignment."""
    return assessment_service.submit_assignment(db, current_user, assignment_id, payload)


@router.post(
    "/quizzes/{quiz_id}/start",
    response_model=StartQuizResponse,
    status_code=status.HTTP_201_CREATED,
)
def start_course_quiz(
    quiz_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StartQuizResponse:
    """Start a timed quiz attempt tracked on the backend."""
    return assessment_service.start_quiz_attempt(db, current_user, quiz_id)


@router.post("/quizzes/{quiz_id}/submit", response_model=SubmitQuizResponse)
def submit_course_quiz(
    quiz_id: UUID,
    payload: SubmitQuizRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SubmitQuizResponse:
    """Score a quiz submission on the backend and return explanations."""
    return assessment_service.submit_quiz_attempt(db, current_user, quiz_id, payload)
