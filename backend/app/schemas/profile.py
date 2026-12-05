from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

RoleLiteral = Literal["student", "admin"]


class AuthMeResponse(BaseModel):
    """Verified user identity returned from backend JWT + role check."""

    user_id: UUID
    email: str | None = None
    phone: str | None = None
    role: RoleLiteral


class ProfileResponse(BaseModel):
    """Student profile payload returned by profile endpoints."""

    id: UUID
    student_code: str
    full_name: str
    email: str | None = None
    phone: str | None = None
    college: str | None = None
    department: str | None = None
    current_study_year: int | None = None
    graduation_year: int | None = None
    avatar_url: str | None = None
    account_status: str
    role: RoleLiteral
    created_at: datetime
    updated_at: datetime


class ProfileUpdateRequest(BaseModel):
    """Strict allow-list of student-editable profile fields.

    Extra fields such as role, student_code, id, or account_status are forbidden.
    """

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    phone: str | None = Field(default=None, max_length=32)
    college: str | None = Field(default=None, max_length=200)
    department: str | None = Field(default=None, max_length=160)
    current_study_year: int | None = Field(default=None, ge=1, le=6)
    graduation_year: int | None = Field(default=None, ge=2020, le=2040)
    avatar_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name", "phone", "college", "department", "avatar_url")
    @classmethod
    def normalize_blank_strings(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed if trimmed else None
