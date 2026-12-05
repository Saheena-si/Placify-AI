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
from app.models.course import (  # noqa: F401
    Course,
    CourseEnrollment,
    CourseLesson,
    CourseLessonProgress,
    CourseModule,
    VideoWatchProgress,
)
from app.models.dashboard import StudentActivity, StudySession  # noqa: F401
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
def course_client() -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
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


def test_course_catalog_search_filters_and_unpublished_protection(course_client) -> None:
    client, _ = course_client

    all_res = client.get("/api/v1/courses")
    assert all_res.status_code == 200
    courses = all_res.json()
    assert len(courses) >= 4
    published = [c for c in courses if c["is_published"]]
    unpublished = [c for c in courses if not c["is_published"]]
    assert len(published) == 4
    assert len(unpublished) >= 1

    # Search filter
    py_res = client.get("/api/v1/courses", params={"search": "Python", "category": "Programming"})
    assert py_res.status_code == 200
    assert any(c["slug"] == "python-programming-for-beginners" for c in py_res.json())

    # Difficulty filter
    inter_res = client.get("/api/v1/courses", params={"difficulty": "intermediate"})
    assert inter_res.status_code == 200
    assert all(c["difficulty"] == "intermediate" for c in inter_res.json())

    # Course details load for published
    pub_id = published[0]["id"]
    detail = client.get(f"/api/v1/courses/{pub_id}")
    assert detail.status_code == 200
    assert len(detail.json()["modules"]) >= 1

    # Unpublished course details & enrollment rejected
    unpub_id = unpublished[0]["id"]
    assert client.get(f"/api/v1/courses/{unpub_id}").status_code == 404


def test_enrollment_auth_duplicate_prevention_and_student_isolation(course_client) -> None:
    client, _ = course_client
    courses = client.get("/api/v1/courses").json()
    published = next(c for c in courses if c["is_published"])
    unpublished = next(c for c in courses if not c["is_published"])

    # Unauthenticated enrollment rejected
    assert client.post(f"/api/v1/courses/{published['id']}/enroll").status_code == 401

    headers_a = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'a@college.edu')}"}
    headers_b = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'b@college.edu')}"}

    # Unpublished course not enrollable
    assert client.post(f"/api/v1/courses/{unpublished['id']}/enroll", headers=headers_a).status_code == 404

    # Authenticated enrollment succeeds
    enr_res = client.post(f"/api/v1/courses/{published['id']}/enroll", headers=headers_a)
    assert enr_res.status_code == 201
    assert enr_res.json()["course_id"] == published["id"]

    # Duplicate enrollment prevented (409)
    dup_res = client.post(f"/api/v1/courses/{published['id']}/enroll", headers=headers_a)
    assert dup_res.status_code == 409

    # Student A sees enrollment; Student B sees none and cannot read Student A's progress
    my_a = client.get("/api/v1/courses/my-enrollments", headers=headers_a).json()
    assert len(my_a) == 1
    my_b = client.get("/api/v1/courses/my-enrollments", headers=headers_b).json()
    assert my_b == []
    assert client.get(f"/api/v1/courses/{published['id']}/progress", headers=headers_b).status_code == 403


def test_lesson_progress_calculation_persistence_and_dashboard_sync(course_client) -> None:
    client, _ = course_client
    student_id = str(uuid4())
    headers = {"Authorization": f"Bearer {_make_token(student_id, 'learner@college.edu')}"}

    courses = client.get("/api/v1/courses", params={"search": "Java Programming"}).json()
    java_course = next(c for c in courses if c["slug"] == "java-programming-for-beginners")
    course_id = java_course["id"]

    assert client.post(f"/api/v1/courses/{course_id}/enroll", headers=headers).status_code == 201
    lessons = client.get(f"/api/v1/courses/{course_id}/lessons", headers=headers).json()
    total_lessons = len(lessons)
    assert total_lessons == 7

    # Start lesson does NOT mark it completed
    start_res = client.post(f"/api/v1/courses/lessons/{lessons[0]['id']}/start", headers=headers)
    assert start_res.status_code == 200
    assert start_res.json()["status"] == "started"
    assert start_res.json()["course_progress_percentage"] == 0.0

    # Complete first 2 lessons -> 2/7 = 28.6%
    client.post(f"/api/v1/courses/lessons/{lessons[0]['id']}/complete", headers=headers)
    comp2 = client.post(
        f"/api/v1/courses/lessons/{lessons[1]['id']}/complete", headers=headers
    ).json()
    assert comp2["status"] == "completed"
    assert comp2["course_progress_percentage"] == round((2 / total_lessons) * 100.0, 1)

    # Fresh token (simulating logout/login) still sees completed lessons and dashboard enrollment
    fresh_headers = {"Authorization": f"Bearer {_make_token(student_id, 'learner@college.edu')}"}
    prog = client.get(f"/api/v1/courses/{course_id}/progress", headers=fresh_headers).json()
    assert prog["completed_required_lessons"] == 2
    assert prog["total_required_lessons"] == total_lessons

    ov = client.get("/api/v1/dashboard/overview", headers=fresh_headers).json()
    assert ov["courses_enrolled"] == 1
    assert ov["courses_completed"] == 0

    lp = client.get("/api/v1/dashboard/learning-progress", headers=fresh_headers).json()
    assert lp["courses_module_available"] is True
    assert len(lp["enrolled_courses"]) == 1
    assert lp["enrolled_courses"][0]["completed_lessons"] == 2
