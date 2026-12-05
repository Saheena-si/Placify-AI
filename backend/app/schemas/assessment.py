from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class AssignmentSubmissionResponse(BaseModel):
    id: UUID
    assignment_id: UUID
    course_id: UUID
    submission_text: str | None = None
    code_submission: str | None = None
    github_url: str | None = None
    status: str
    score: int | None = None
    feedback: str | None = None
    submitted_at: datetime
    reviewed_at: datetime | None = None


class AssignmentResponse(BaseModel):
    id: UUID
    course_id: UUID
    course_title: str | None = None
    title: str
    description: str
    instructions: str
    difficulty: str
    evaluation_criteria: list[str]
    is_mandatory: bool
    due_date: datetime | None = None
    latest_submission: AssignmentSubmissionResponse | None = None
    submission_history: list[AssignmentSubmissionResponse] = Field(default_factory=list)


class SubmitAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    submission_text: str | None = Field(default=None, max_length=6000)
    code_submission: str | None = Field(default=None, max_length=15000)
    github_url: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def require_some_content(self) -> "SubmitAssignmentRequest":
        has_text = bool(self.submission_text and self.submission_text.strip())
        has_code = bool(self.code_submission and self.code_submission.strip())
        has_url = bool(self.github_url and self.github_url.strip())
        if not (has_text or has_code or has_url):
            raise ValueError("Provide submission notes, code, or a GitHub URL.")
        if has_url and not str(self.github_url).strip().startswith(("http://", "https://")):
            raise ValueError("GitHub URL must start with http:// or https://.")
        return self


class QuizQuestionPublicResponse(BaseModel):
    """Question returned BEFORE submission (never includes correct_options!)."""

    id: UUID
    question_text: str
    question_type: Literal["single_choice", "multiple_select"]
    options: list[str]
    code_snippet: str | None = None
    order_index: int


class QuizQuestionResultResponse(QuizQuestionPublicResponse):
    """Question returned AFTER submission with correct answers and explanation."""

    selected_options: list[int]
    correct_options: list[int]
    is_correct: bool
    explanation: str


class QuizAttemptSummaryResponse(BaseModel):
    id: UUID
    quiz_id: UUID
    status: str
    score_percentage: float
    correct_count: int
    total_questions: int
    passed: bool
    started_at: datetime
    submitted_at: datetime | None = None


class QuizResponse(BaseModel):
    id: UUID
    course_id: UUID
    course_title: str | None = None
    title: str
    topic: str
    description: str | None = None
    passing_percentage: int
    time_limit_minutes: int | None = None
    is_final_assessment: bool
    questions: list[QuizQuestionPublicResponse]
    attempts: list[QuizAttemptSummaryResponse] = Field(default_factory=list)
    best_score: float | None = None
    passed: bool = False


class StartQuizResponse(BaseModel):
    attempt_id: UUID
    quiz_id: UUID
    started_at: datetime
    time_limit_minutes: int | None = None


class SubmitQuizRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    attempt_id: UUID | None = None
    answers: dict[str, list[int]]


class SubmitQuizResponse(BaseModel):
    attempt: QuizAttemptSummaryResponse
    question_results: list[QuizQuestionResultResponse]
    areas_to_improve: list[str]


class CourseAssessmentsResponse(BaseModel):
    course_id: UUID
    course_title: str
    assignments: list[AssignmentResponse]
    quizzes: list[QuizResponse]


class AssessmentsOverviewResponse(BaseModel):
    available_assignments: list[AssignmentResponse]
    quizzes: list[QuizResponse]
    areas_to_improve: list[str]
