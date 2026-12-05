from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CourseResourceItem(BaseModel):
    title: str
    url: str
    resource_type: str = "article"


class CourseSummaryResponse(BaseModel):
    id: UUID
    title: str
    slug: str
    description: str
    category: str
    difficulty: str
    instructor_name: str
    thumbnail_url: str | None = None
    estimated_duration: str
    is_free: bool
    is_published: bool
    module_count: int
    lesson_count: int
    is_enrolled: bool = False
    enrollment_status: str | None = None
    progress_percentage: float = 0.0


class CourseLessonResponse(BaseModel):
    id: UUID
    module_id: UUID
    course_id: UUID
    title: str
    description: str | None = None
    learning_objectives: list[str]
    content: str
    notes: str | None = None
    resources: list[CourseResourceItem]
    video_url: str | None = None
    video_provider: str
    estimated_duration_minutes: int
    order_index: int
    is_required: bool
    is_published: bool
    lesson_status: str | None = None
    watched_percentage: float = 0.0
    is_verified_playback: bool = False


class CourseModuleWithLessonsResponse(BaseModel):
    id: UUID
    course_id: UUID
    title: str
    description: str | None = None
    order_index: int
    lessons: list[CourseLessonResponse]


class CourseDetailResponse(CourseSummaryResponse):
    learning_objectives: list[str]
    syllabus: list[str]
    certificate_min_lesson_pct: int
    certificate_min_quiz_pct: int
    modules: list[CourseModuleWithLessonsResponse]


class EnrollmentResponse(BaseModel):
    id: UUID
    course_id: UUID
    course_title: str
    course_slug: str
    category: str
    difficulty: str
    thumbnail_url: str | None = None
    status: str
    progress_percentage: float
    completed_lessons: int
    total_lessons: int
    last_accessed_lesson_id: UUID | None = None
    last_accessed_lesson_title: str | None = None
    enrolled_at: datetime
    completed_at: datetime | None = None


class CourseProgressResponse(BaseModel):
    course_id: UUID
    enrollment_status: str
    completed_required_lessons: int
    total_required_lessons: int
    progress_percentage: float
    completed_lesson_ids: list[UUID]
    last_accessed_lesson_id: UUID | None = None


class LessonProgressResponse(BaseModel):
    lesson_id: UUID
    course_id: UUID
    status: str
    started_at: datetime | None = None
    completed_at: datetime | None = None
    video_started: bool = False
    watched_duration_seconds: int = 0
    total_duration_seconds: int = 0
    watched_percentage: float = 0.0
    is_verified_playback: bool = False
    course_progress_percentage: float = 0.0


class VideoProgressUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    watched_duration_seconds: int = Field(..., ge=0, le=86400)
    total_duration_seconds: int = Field(..., ge=1, le=86400)
    provider: Literal["html5", "youtube", "external"] = "external"
