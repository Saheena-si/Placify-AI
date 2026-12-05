from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    AuthenticatedUser,
    get_current_user,
    get_optional_current_user,
)
from app.schemas.course import (
    CourseDetailResponse,
    CourseLessonResponse,
    CourseModuleWithLessonsResponse,
    CourseProgressResponse,
    CourseSummaryResponse,
    EnrollmentResponse,
    LessonProgressResponse,
    VideoProgressUpdateRequest,
)
from app.services import course_service

router = APIRouter(prefix="/courses", tags=["Free Courses"])


@router.get("", response_model=list[CourseSummaryResponse])
def list_courses(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    difficulty: str | None = Query(default=None),
    include_upcoming: bool = Query(default=True),
    current_user: AuthenticatedUser | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> list[CourseSummaryResponse]:
    """List free courses with optional search, category, and difficulty filters."""
    return course_service.list_catalog_courses(
        db=db,
        current_user=current_user,
        search=search,
        category=category,
        difficulty=difficulty,
        include_upcoming=include_upcoming,
    )


@router.get("/my-enrollments", response_model=list[EnrollmentResponse])
def read_my_enrollments(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[EnrollmentResponse]:
    """Return all courses enrolled by the authenticated student."""
    return course_service.get_my_enrollments(db, current_user)


@router.get("/{course_id}", response_model=CourseDetailResponse)
def read_course_detail(
    course_id: UUID,
    current_user: AuthenticatedUser | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> CourseDetailResponse:
    """Fetch course details, syllabus, modules, and lessons."""
    return course_service.get_course_detail(db, course_id, current_user)


@router.get("/{course_id}/modules", response_model=list[CourseModuleWithLessonsResponse])
def read_course_modules(
    course_id: UUID,
    current_user: AuthenticatedUser | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> list[CourseModuleWithLessonsResponse]:
    """Return modules for a published course."""
    return course_service.get_course_modules(db, course_id, current_user)


@router.get("/{course_id}/lessons", response_model=list[CourseLessonResponse])
def read_course_lessons(
    course_id: UUID,
    current_user: AuthenticatedUser | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> list[CourseLessonResponse]:
    """Return ordered lessons for a published course."""
    return course_service.get_course_lessons(db, course_id, current_user)


@router.post(
    "/{course_id}/enroll",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_201_CREATED,
)
def enroll_course(
    course_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EnrollmentResponse:
    """Enroll the authenticated student in a free published course."""
    return course_service.enroll_in_course(db, current_user, course_id)


@router.get("/{course_id}/progress", response_model=CourseProgressResponse)
def read_course_progress(
    course_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CourseProgressResponse:
    """Return verified backend course progress for an enrolled student."""
    return course_service.get_course_progress(db, current_user, course_id)


@router.post("/lessons/{lesson_id}/start", response_model=LessonProgressResponse)
def start_lesson(
    lesson_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LessonProgressResponse:
    """Record lesson access without marking it completed."""
    return course_service.mark_lesson_started(db, current_user, lesson_id)


@router.post("/lessons/{lesson_id}/complete", response_model=LessonProgressResponse)
def complete_lesson(
    lesson_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LessonProgressResponse:
    """Mark a course lesson completed and recalculate course progress."""
    return course_service.complete_lesson(db, current_user, lesson_id)


@router.get("/lessons/{lesson_id}/progress", response_model=LessonProgressResponse)
def read_lesson_progress(
    lesson_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LessonProgressResponse:
    """Read lesson progress and video watch state."""
    return course_service.get_lesson_progress_detail(db, current_user, lesson_id)


@router.post("/lessons/{lesson_id}/video-progress", response_model=LessonProgressResponse)
def update_video_progress(
    lesson_id: UUID,
    payload: VideoProgressUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LessonProgressResponse:
    """Update verified playback duration when provider supports playback events."""
    return course_service.update_video_progress(db, current_user, lesson_id, payload)
