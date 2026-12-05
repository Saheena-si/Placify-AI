from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DSAExample(BaseModel):
    input: str
    output: str


class DSAProblemResponse(BaseModel):
    id: UUID
    title: str
    slug: str
    topic: str
    difficulty: Literal["Easy", "Medium", "Hard"]
    statement: str
    examples: list[DSAExample]
    constraints: list[str]
    hints: list[str]
    editorial: str
    python_solution: str
    java_solution: str
    external_practice_url: str | None = None
    status: Literal["unsolved", "attempted", "solved"] = "unsolved"
    is_bookmarked: bool = False
    in_revision_list: bool = False
    notes: str | None = None
    last_language: str = "Python"
    last_code_draft: str | None = None
    solved_at: datetime | None = None


class DSAStatsResponse(BaseModel):
    total_problems: int
    solved_count: int
    attempted_count: int
    easy_solved: int
    medium_solved: int
    hard_solved: int
    bookmarked_count: int
    revision_count: int
    topic_breakdown: dict[str, dict[str, int]]


class UpdateDSAProgressRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["unsolved", "attempted", "solved"] | None = None
    is_bookmarked: bool | None = None
    in_revision_list: bool | None = None
    notes: str | None = Field(default=None, max_length=4000)
    last_language: Literal["Python", "Java"] | None = None
    last_code_draft: str | None = Field(default=None, max_length=15000)


class PlacementGoalResponse(BaseModel):
    target_role: str
    target_companies: list[str]
    daily_dsa_goal: int
    resume_status: str
    target_deadline: date | None = None


class PlacementGoalUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target_role: str = Field(..., min_length=2, max_length=160)
    target_companies: list[str] = Field(default_factory=list, max_length=30)
    daily_dsa_goal: int = Field(default=2, ge=1, le=50)
    resume_status: Literal["not_started", "draft", "reviewed", "ready"] = "not_started"
    target_deadline: date | None = None


ApplicationStatusLiteral = Literal[
    "Interested",
    "Preparing",
    "Applied",
    "Online Assessment",
    "Technical Interview",
    "HR Interview",
    "Selected",
    "Rejected",
]


class JobApplicationCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company_name: str = Field(..., min_length=1, max_length=160)
    job_role: str = Field(..., min_length=2, max_length=160)
    status: ApplicationStatusLiteral = "Interested"
    application_date: date | None = None
    interview_round: str | None = Field(default=None, max_length=120)
    interview_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class JobApplicationUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company_name: str | None = Field(default=None, min_length=1, max_length=160)
    job_role: str | None = Field(default=None, min_length=2, max_length=160)
    status: ApplicationStatusLiteral | None = None
    application_date: date | None = None
    interview_round: str | None = Field(default=None, max_length=120)
    interview_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class JobApplicationResponse(BaseModel):
    id: UUID
    company_name: str
    job_role: str
    status: str
    application_date: date | None = None
    interview_round: str | None = None
    interview_date: date | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class ChecklistItemCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: Literal[
        "OOP", "DBMS", "Operating Systems", "Computer Networks", "Aptitude", "Resume", "General"
    ]
    title: str = Field(..., min_length=2, max_length=220)


class ChecklistItemUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_completed: bool


class ChecklistItemResponse(BaseModel):
    id: UUID
    category: str
    title: str
    is_completed: bool


class StudentSkillCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    category: str = Field(default="Programming", max_length=60)
    proficiency: Literal["Beginner", "Intermediate", "Advanced"] = "Intermediate"
    needs_improvement: bool = False


class StudentSkillResponse(BaseModel):
    id: UUID
    name: str
    category: str
    proficiency: str
    needs_improvement: bool


class PlacementOverviewResponse(BaseModel):
    goal: PlacementGoalResponse
    applications: list[JobApplicationResponse]
    checklist: list[ChecklistItemResponse]
    skills: list[StudentSkillResponse]
    dsa_stats: DSAStatsResponse
