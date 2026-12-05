from datetime import datetime, timedelta, timezone
from typing import Generator
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, get_settings
from app.core.database import Base, get_db
from app.main import app
from app.models.dashboard import StudentActivity, StudySession  # noqa: F401
from app.models.dsa_placement import (  # noqa: F401
    DSAProblem,
    DSAUserProgress,
    JobApplication,
    PlacementChecklistItem,
    PlacementGoal,
    StudentSkill,
)
from app.models.user import Profile, UserRole  # noqa: F401

TEST_JWT_SECRET = "test-supabase-jwt-secret-key-for-unit-tests-only"


def _make_token(user_id: str, email: str = "student@college.edu") -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": user_id,
            "email": email,
            "aud": "authenticated",
            "exp": now + timedelta(hours=1),
            "iat": now,
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


@pytest.fixture()
def dsa_client() -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def override_settings() -> Settings:
        return Settings(
            supabase_jwt_secret=TEST_JWT_SECRET,
            database_url="sqlite:///:memory:",
        )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = override_settings

    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_dsa_practice_and_placement_tracker_isolation(dsa_client) -> None:
    client, _ = dsa_client
    headers_a = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'a@college.edu')}"}
    headers_b = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'b@college.edu')}"}

    problems = client.get("/api/v1/dsa/problems", headers=headers_a).json()
    assert len(problems) == 15

    # Solve first problem for Student A
    prob_id = problems[0]["id"]
    upd = client.patch(
        f"/api/v1/dsa/problems/{prob_id}/progress",
        headers=headers_a,
        json={"status": "solved", "is_bookmarked": True, "last_language": "Python"},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "solved"

    assert client.get("/api/v1/dsa/stats", headers=headers_a).json()["solved_count"] == 1
    assert client.get("/api/v1/dsa/stats", headers=headers_b).json()["solved_count"] == 0

    # Placement tracker CRUD + isolation
    app_res = client.post(
        "/api/v1/placement/applications",
        headers=headers_a,
        json={"company_name": "Atlassian", "job_role": "SDE Intern", "status": "Applied"},
    )
    assert app_res.status_code == 201
    app_id = app_res.json()["id"]

    # Student B cannot update or delete Student A's application
    assert (
        client.patch(
            f"/api/v1/placement/applications/{app_id}",
            headers=headers_b,
            json={"status": "Selected"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/placement/applications/{app_id}", headers=headers_b).status_code == 404

    ov_a = client.get("/api/v1/placement/overview", headers=headers_a).json()
    assert len(ov_a["applications"]) == 1
    ov_b = client.get("/api/v1/placement/overview", headers=headers_b).json()
    assert ov_b["applications"] == []
