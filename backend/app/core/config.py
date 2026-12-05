import json
from functools import lru_cache
from pathlib import Path
from typing import Annotated, List
from urllib.parse import urlparse

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

_BACKEND_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

_DB_PLACEHOLDER_MARKERS = (
    "YOUR-DATABASE-PASSWORD",
    "your-db-password",
    "your-project-ref",
)


def normalize_supabase_origin(url: str) -> str:
    """Return the bare scheme://host[:port] origin for a Supabase URL.

    Strips accidental suffixes such as '/rest/v1/' or trailing slashes so
    auth endpoints like '/auth/v1/.well-known/jwks.json' resolve cleanly.
    """
    cleaned = url.strip().strip('"').strip("'").rstrip("/")
    if not cleaned:
        return ""
    parsed = urlparse(cleaned)
    if parsed.scheme and parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}"
    return cleaned


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "Placify AI API"
    app_version: str = "0.1.0"
    environment: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    cors_origins: Annotated[List[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # Database & Supabase (configured in Phase 3)
    database_url: str = ""
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # Google Gemini AI (configured in Phase 5)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Security & Certificates
    certificate_base_verify_url: str = "http://localhost:5173/verify"

    model_config = SettingsConfigDict(
        env_file=_BACKEND_ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("supabase_url", mode="before")
    @classmethod
    def sanitize_supabase_url(cls, value: str) -> str:
        if isinstance(value, str):
            return normalize_supabase_origin(value)
        return value

    def database_url_config_issue(self) -> str | None:
        """Return a safe, non-secret reason if DATABASE_URL looks unconfigured."""
        if not self.database_url.strip():
            return "DATABASE_URL is not set in backend/.env."
        for marker in _DB_PLACEHOLDER_MARKERS:
            if marker in self.database_url:
                return (
                    f"DATABASE_URL in backend/.env still contains placeholder text ({marker}). "
                    "Replace it with your real Supabase database password."
                )
        return None

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | List[str]) -> List[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                parsed = json.loads(stripped)
                if isinstance(parsed, list):
                    return [
                        str(origin).strip().rstrip("/")
                        for origin in parsed
                        if str(origin).strip()
                    ]
            return [
                origin.strip().rstrip("/")
                for origin in stripped.split(",")
                if origin.strip()
            ]
        if isinstance(value, list):
            return [
                str(origin).strip().rstrip("/")
                for origin in value
                if str(origin).strip()
            ]
        return value


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
