from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ActiveRoadmapSummary(BaseModel):
    """Summary of the student's active personalized roadmap."""

    id: UUID
    title: str
    learning_goal: str
    total_modules: int
    completed_modules: int
    current_module: str | None = None
    progress_percentage: float
    estimated_duration: str | None = None
    status: str


class DashboardOverviewResponse(BaseModel):
    """Top-level personalized metrics derived from real DB records."""

    student_name: str
    student_code: str
    college: str | None = None
    department: str | None = None
    graduation_year: int | None = None
    overall_preparation_progress: float
    total_learning_hours: float
    daily_learning_streak: int
    dsa_problems_solved: int | None = None
    courses_enrolled: int
    courses_completed: int
    certificates_earned: int | None = None
    projects_completed: int | None = None
    active_roadmap: ActiveRoadmapSummary | None = None
    placement_summary: dict[str, str | int | float | None]


class DailyActivityPoint(BaseModel):
    """Single day bucket for the weekly Recharts visualization."""

    date: date
    day_label: str
    hours: float
    sessions_count: int


class DashboardActivityResponse(BaseModel):
    """Weekly study activity summary computed from study_sessions."""

    weekly_hours: float
    total_sessions: int
    active_days: int
    has_activity: bool
    daily: list[DailyActivityPoint]


class RecentActivityItem(BaseModel):
    """Single recent activity entry."""

    id: UUID
    activity_type: str
    title: str
    description: str | None = None
    entity_type: str | None = None
    entity_id: UUID | None = None
    created_at: datetime


class RecentActivitiesResponse(BaseModel):
    """Recent activity feed."""

    items: list[RecentActivityItem]


class ContinueLearningCourseItem(BaseModel):
    """Enrolled course item for Continue Learning and Enrolled Courses widgets."""

    course_id: UUID
    title: str
    slug: str
    category: str
    difficulty: str
    thumbnail_url: str | None = None
    enrollment_status: str
    progress_percentage: float
    completed_lessons: int
    total_lessons: int
    last_accessed_lesson_id: UUID | None = None
    last_accessed_lesson_title: str | None = None
    enrolled_at: datetime


class LearningProgressResponse(BaseModel):
    """Combined continue-learning and enrolled-courses state."""

    continue_learning: list[ContinueLearningCourseItem]
    enrolled_courses: list[ContinueLearningCourseItem]
    courses_module_available: bool


class RecommendationItem(BaseModel):
    """Personalized recommendation backed by persisted AI or learning records."""

    id: UUID
    title: str
    description: str
    recommendation_type: str
    target_route: str | None = None
    status: str
    created_at: datetime


class RecommendationsResponse(BaseModel):
    """Recommendations widget response."""

    items: list[RecommendationItem]
    ai_module_available: bool


class LogStudySessionRequest(BaseModel):
    """Validated payload for logging a real student study session."""

    model_config = ConfigDict(extra="forbid")

    topic: str = Field(..., min_length=2, max_length=200)
    source_type: Literal[
        "course_lesson", "ai_tutor", "roadmap", "dsa_practice", "self_study"
    ] = "self_study"
    duration_minutes: int = Field(..., ge=1, le=720)
    session_date: date | None = None
    notes: str | None = Field(default=None, max_length=1000)


class StudySessionResponse(BaseModel):
    """Persisted study session record."""

    id: UUID
    topic: str
    source_type: str
    duration_minutes: int
    session_date: date
    notes: str | None = None
    created_at: datetime
