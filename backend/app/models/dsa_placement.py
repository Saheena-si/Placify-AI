from datetime import date, datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DSAProblem(Base):
    """Curated DSA practice problem with Python/Java examples and editorial."""

    __tablename__ = "dsa_problems"
    __table_args__ = (
        CheckConstraint("difficulty IN ('Easy', 'Medium', 'Hard')", name="ck_dsa_difficulty"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    topic: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    difficulty: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    statement: Mapped[str] = mapped_column(Text, nullable=False)
    examples: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    constraints: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    hints: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    editorial: Mapped[str] = mapped_column(Text, nullable=False)
    python_solution: Mapped[str] = mapped_column(Text, nullable=False)
    java_solution: Mapped[str] = mapped_column(Text, nullable=False)
    external_practice_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )


class DSAUserProgress(Base):
    """Per-student solved status, bookmarks, revision list, and code draft."""

    __tablename__ = "dsa_user_progress"
    __table_args__ = (
        UniqueConstraint("student_id", "problem_id", name="uq_dsa_progress_student_problem"),
        CheckConstraint("status IN ('unsolved', 'attempted', 'solved')", name="ck_dsa_prog_status"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    problem_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("dsa_problems.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="unsolved")
    is_bookmarked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    in_revision_list: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_language: Mapped[str] = mapped_column(String(30), nullable=False, default="Python")
    last_code_draft: Mapped[str | None] = mapped_column(Text, nullable=True)
    solved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )


class PlacementGoal(Base):
    """Student's placement target role, companies, daily DSA goal, and resume readiness."""

    __tablename__ = "placement_goals"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    target_role: Mapped[str] = mapped_column(String(160), nullable=False, default="Software Engineer")
    target_companies: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    daily_dsa_goal: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    resume_status: Mapped[str] = mapped_column(String(30), nullable=False, default="not_started")
    target_deadline: Mapped[date | None] = mapped_column(Date, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )


class JobApplication(Base):
    """Private placement job application tracker entry."""

    __tablename__ = "job_applications"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    company_name: Mapped[str] = mapped_column(String(160), nullable=False)
    job_role: Mapped[str] = mapped_column(String(160), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="Interested")
    application_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    interview_round: Mapped[str | None] = mapped_column(String(120), nullable=True)
    interview_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )


class PlacementChecklistItem(Base):
    """Student preparation checklist item across CS core subjects & aptitude."""

    __tablename__ = "placement_checklist_items"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    is_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )


class StudentSkill(Base):
    """Student skill inventory and improvement tracker."""

    __tablename__ = "student_skills"
    __table_args__ = (UniqueConstraint("student_id", "name", name="uq_student_skill_name"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False, default="Programming")
    proficiency: Mapped[str] = mapped_column(String(30), nullable=False, default="Intermediate")
    needs_improvement: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
