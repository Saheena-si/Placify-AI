from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class AIStatusResponse(BaseModel):
    """Safe Gemini integration status (never reveals API keys)."""

    configured: bool
    model: str
    message: str


class ChatRequest(BaseModel):
    """Student chat message payload."""

    model_config = ConfigDict(extra="forbid")

    conversation_id: UUID | None = None
    message: str = Field(..., min_length=1, max_length=4000)


class AIMessageResponse(BaseModel):
    """Single message in an AI conversation."""

    id: UUID
    conversation_id: UUID
    role: Literal["user", "assistant", "system"]
    content: str
    message_type: str
    structured_payload: dict[str, Any] | None = None
    created_at: datetime


class AIConversationSummary(BaseModel):
    """Conversation metadata for the history sidebar."""

    id: UUID
    title: str
    learning_goal: str | None = None
    knowledge_level: str | None = None
    preferred_language: str | None = None
    weekly_hours: str | None = None
    created_at: datetime
    updated_at: datetime


class AIConversationDetailResponse(AIConversationSummary):
    """Conversation with ordered messages."""

    messages: list[AIMessageResponse]


class ChatResponse(BaseModel):
    """Reply returned from POST /api/v1/ai/chat."""

    conversation: AIConversationSummary
    user_message: AIMessageResponse
    assistant_message: AIMessageResponse


class GenerateRoadmapRequest(BaseModel):
    """Input for AI personalized roadmap generation."""

    model_config = ConfigDict(extra="forbid")

    learning_goal: str = Field(..., min_length=2, max_length=200)
    knowledge_level: Literal["beginner", "intermediate", "advanced"] = "beginner"
    preferred_language: str = Field(default="Python", min_length=1, max_length=60)
    weekly_hours: str = Field(default="6-8 hours/week", min_length=1, max_length=60)
    additional_notes: str | None = Field(default=None, max_length=1000)
    regenerate_roadmap_id: UUID | None = None


class RoadmapLessonResponse(BaseModel):
    """Lesson inside a roadmap module."""

    id: UUID
    module_id: UUID
    title: str
    topic: str
    difficulty: str
    estimated_duration: str | None = None
    lesson_content: dict[str, Any] | None = None
    order_index: int
    is_completed: bool
    completed_at: datetime | None = None


class RoadmapModuleResponse(BaseModel):
    """Module inside a personalized roadmap."""

    id: UUID
    title: str
    description: str | None = None
    topics: list[str]
    resources: list[str]
    estimated_duration: str | None = None
    order_index: int
    status: str
    lessons: list[RoadmapLessonResponse]


class RoadmapResponse(BaseModel):
    """Full personalized roadmap."""

    id: UUID
    title: str
    learning_goal: str
    description: str
    difficulty: str
    estimated_duration: str | None = None
    required_skills: list[str]
    prerequisites: list[str]
    status: str
    progress_percentage: float
    created_at: datetime
    updated_at: datetime
    modules: list[RoadmapModuleResponse]


class UpdateRoadmapRequest(BaseModel):
    """Allowed roadmap updates (pause/resume/complete or validated lesson completion)."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["active", "paused", "completed"] | None = None
    complete_lesson_id: UUID | None = None


class GenerateLessonRequest(BaseModel):
    """Request an interactive structured AI lesson."""

    model_config = ConfigDict(extra="forbid")

    topic: str = Field(..., min_length=2, max_length=200)
    learning_level: Literal["beginner", "intermediate", "advanced"] = "beginner"
    preferred_language: str = Field(default="Python", min_length=1, max_length=60)
    roadmap_lesson_id: UUID | None = None
    conversation_id: UUID | None = None


class StructuredLessonPayload(BaseModel):
    """11-part interactive lesson structure."""

    topic_introduction: str
    simple_explanation: str
    real_world_example: str
    code_example: str
    line_by_line_explanation: list[str]
    dry_run: str
    practice_question: str
    next_lesson_recommendation: str


class GenerateLessonResponse(BaseModel):
    """Generated interactive lesson response."""

    topic: str
    learning_level: str
    preferred_language: str
    lesson: StructuredLessonPayload
    roadmap_lesson_id: UUID | None = None


class EvaluateAnswerRequest(BaseModel):
    """Student practice answer or code submission for AI evaluation."""

    model_config = ConfigDict(extra="forbid")

    topic: str = Field(..., min_length=2, max_length=200)
    question: str = Field(..., min_length=3, max_length=2000)
    student_answer: str = Field(..., min_length=1, max_length=6000)
    preferred_language: str = Field(default="Python", min_length=1, max_length=60)
    roadmap_lesson_id: UUID | None = None
    conversation_id: UUID | None = None


class StructuredEvaluationPayload(BaseModel):
    """Structured Gemini answer evaluation."""

    score: int = Field(..., ge=0, le=100)
    passed: bool
    correctness_summary: str
    explanation_quality: str
    understanding_level: str
    missing_concepts: list[str]
    weak_areas: list[str]
    constructive_feedback: str
    suggested_improvement: str
    revision_recommendation: str


class EvaluateAnswerResponse(BaseModel):
    """Evaluation result returned to the student."""

    evaluation: StructuredEvaluationPayload
    lesson_marked_completed: bool
    updated_weak_topics: list[str]


class UpdateRecommendationRequest(BaseModel):
    """Dismiss or mark complete a recommendation."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "dismissed"]


# Internal Pydantic models for validating Gemini JSON outputs
class GeneratedLessonSpec(BaseModel):
    title: str
    topic: str
    estimated_duration: str = "25 mins"


class GeneratedModuleSpec(BaseModel):
    title: str
    description: str
    estimated_duration: str = "1 week"
    topics: list[str] = Field(default_factory=list)
    resources: list[str] = Field(default_factory=list)
    lessons: list[GeneratedLessonSpec] = Field(default_factory=list)


class GeneratedRoadmapSpec(BaseModel):
    title: str
    learning_goal: str
    description: str
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    estimated_duration: str = "8 weeks"
    required_skills: list[str] = Field(default_factory=list)
    prerequisites: list[str] = Field(default_factory=list)
    modules: list[GeneratedModuleSpec]
