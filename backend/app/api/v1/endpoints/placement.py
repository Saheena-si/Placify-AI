from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.dsa_placement import (
    ChecklistItemCreateRequest,
    ChecklistItemResponse,
    ChecklistItemUpdateRequest,
    JobApplicationCreateRequest,
    JobApplicationResponse,
    JobApplicationUpdateRequest,
    PlacementGoalResponse,
    PlacementGoalUpdateRequest,
    PlacementOverviewResponse,
    StudentSkillCreateRequest,
    StudentSkillResponse,
)
from app.services import dsa_placement_service

router = APIRouter(prefix="/placement", tags=["Placement Tracker"])


@router.get("/overview", response_model=PlacementOverviewResponse)
def read_placement_overview(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PlacementOverviewResponse:
    """Fetch student-private placement goals, applications, checklist, skills, and DSA stats."""
    return dsa_placement_service.get_placement_overview(db, current_user)


@router.put("/goal", response_model=PlacementGoalResponse)
def update_placement_goal(
    payload: PlacementGoalUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PlacementGoalResponse:
    """Update student's placement career goal, target companies, and resume readiness."""
    return dsa_placement_service.upsert_placement_goal(db, current_user, payload)


@router.post(
    "/applications",
    response_model=JobApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_application(
    payload: JobApplicationCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobApplicationResponse:
    """Add a job application to the student's private tracker."""
    return dsa_placement_service.create_job_application(db, current_user, payload)


@router.patch("/applications/{app_id}", response_model=JobApplicationResponse)
def edit_application(
    app_id: UUID,
    payload: JobApplicationUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobApplicationResponse:
    """Update a job application owned by the authenticated student."""
    return dsa_placement_service.update_job_application(db, current_user, app_id, payload)


@router.delete(
    "/applications/{app_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def remove_application(
    app_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a job application owned by the authenticated student."""
    dsa_placement_service.delete_job_application(db, current_user, app_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/checklist",
    response_model=ChecklistItemResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_checklist(
    payload: ChecklistItemCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChecklistItemResponse:
    """Add a CS core subject or aptitude preparation checklist item."""
    return dsa_placement_service.add_checklist_item(db, current_user, payload)


@router.patch("/checklist/{item_id}", response_model=ChecklistItemResponse)
def toggle_checklist(
    item_id: UUID,
    payload: ChecklistItemUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChecklistItemResponse:
    """Toggle checklist item completion status."""
    return dsa_placement_service.toggle_checklist_item(
        db, current_user, item_id, payload.is_completed
    )


@router.post(
    "/skills",
    response_model=StudentSkillResponse,
    status_code=status.HTTP_201_CREATED,
)
def upsert_skill(
    payload: StudentSkillCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudentSkillResponse:
    """Add or update a skill in the student's placement inventory."""
    return dsa_placement_service.add_student_skill(db, current_user, payload)


@router.delete(
    "/skills/{skill_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def remove_skill(
    skill_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Remove a skill owned by the authenticated student."""
    dsa_placement_service.delete_student_skill(db, current_user, skill_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
