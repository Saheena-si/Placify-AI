from datetime import date, datetime, timedelta, timezone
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
from app.models.user import Profile, UserRole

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
def dashboard_client() -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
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


def test_dashboard_requires_authentication(dashboard_client) -> None:
    client, _ = dashboard_client
    for endpoint in (
        "/api/v1/dashboard/overview",
        "/api/v1/dashboard/activity",
        "/api/v1/dashboard/recent-activities",
        "/api/v1/dashboard/learning-progress",
        "/api/v1/dashboard/recommendations",
    ):
        assert client.get(endpoint).status_code == 401

    assert (
        client.post(
            "/api/v1/dashboard/study-sessions",
            json={"topic": "Arrays", "duration_minutes": 30},
        ).status_code
        == 401
    )


def test_dashboard_empty_states_and_real_student_name(dashboard_client) -> None:
    client, SessionLocal = dashboard_client
    student_id = uuid4()
    with SessionLocal() as db:
        db.add(
            Profile(
                id=student_id,
                student_code="STU-DASH0001",
                full_name="Kabir Nair",
                email="kabir@college.edu",
            )
        )
        db.add(UserRole(user_id=student_id, role="student"))
        db.commit()

    headers = {"Authorization": f"Bearer {_make_token(str(student_id), 'kabir@college.edu')}"}

    overview = client.get("/api/v1/dashboard/overview", headers=headers)
    assert overview.status_code == 200
    data = overview.json()
    assert data["student_name"] == "Kabir Nair"
    assert data["total_learning_hours"] == 0.0
    assert data["daily_learning_streak"] == 0
    assert data["active_roadmap"] is None
    assert data["dsa_problems_solved"] is None

    activity = client.get("/api/v1/dashboard/activity", headers=headers)
    assert activity.status_code == 200
    act_data = activity.json()
    assert act_data["has_activity"] is False
    assert act_data["weekly_hours"] == 0.0
    assert len(act_data["daily"]) == 7

    recent = client.get("/api/v1/dashboard/recent-activities", headers=headers)
    assert recent.status_code == 200
    assert recent.json()["items"] == []


def test_dashboard_study_sessions_streak_and_student_isolation(dashboard_client) -> None:
    client, _ = dashboard_client
    student_a = str(uuid4())
    student_b = str(uuid4())
    headers_a = {"Authorization": f"Bearer {_make_token(student_a, 'a@college.edu')}"}
    headers_b = {"Authorization": f"Bearer {_make_token(student_b, 'b@college.edu')}"}

    today = date.today()
    yesterday = today - timedelta(days=1)

    res1 = client.post(
        "/api/v1/dashboard/study-sessions",
        headers=headers_a,
        json={"topic": "Binary Search", "duration_minutes": 60, "session_date": str(yesterday)},
    )
    assert res1.status_code == 201

    res2 = client.post(
        "/api/v1/dashboard/study-sessions",
        headers=headers_a,
        json={"topic": "Two Pointers", "duration_minutes": 90, "session_date": str(today)},
    )
    assert res2.status_code == 201

    ov_a = client.get("/api/v1/dashboard/overview", headers=headers_a).json()
    assert ov_a["total_learning_hours"] == 2.5
    assert ov_a["daily_learning_streak"] == 2

    act_a = client.get("/api/v1/dashboard/activity", headers=headers_a).json()
    assert act_a["has_activity"] is True
    assert act_a["total_sessions"] == 2
    assert act_a["active_days"] == 2

    recent_a = client.get("/api/v1/dashboard/recent-activities", headers=headers_a).json()
    assert len(recent_a["items"]) == 2

    # Student B must see zero hours and zero activities from Student A
    ov_b = client.get("/api/v1/dashboard/overview", headers=headers_b).json()
    assert ov_b["total_learning_hours"] == 0.0
    assert ov_b["daily_learning_streak"] == 0
    recent_b = client.get("/api/v1/dashboard/recent-activities", headers=headers_b).json()
    assert recent_b["items"] == []
