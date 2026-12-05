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
from app.models.assessment import (  # noqa: F401
    AssignmentSubmission,
    CourseAssignment,
    CourseQuiz,
    QuizAttempt,
    QuizQuestion,
)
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
def assessment_client() -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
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


def test_assignment_submission_and_quiz_scoring(assessment_client) -> None:
    client, SessionLocal = assessment_client
    headers = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'quiz@college.edu')}"}

    courses = client.get("/api/v1/courses", params={"search": "Python Programming"}).json()
    py_course = next(c for c in courses if c["slug"] == "python-programming-for-beginners")
    course_id = py_course["id"]

    # Unenrolled student cannot access course assessments
    assert client.get(f"/api/v1/assessments/courses/{course_id}", headers=headers).status_code == 403

    assert client.post(f"/api/v1/courses/{course_id}/enroll", headers=headers).status_code == 201

    assess = client.get(f"/api/v1/assessments/courses/{course_id}", headers=headers).json()
    assert len(assess["assignments"]) >= 1
    assert len(assess["quizzes"]) >= 1

    # Quiz questions before submission must NOT expose correct_options
    quiz = assess["quizzes"][0]
    for q in quiz["questions"]:
        assert "correct_options" not in q

    # Submit assignment -> status must remain 'submitted', NOT auto-approved
    assign_id = assess["assignments"][0]["id"]
    sub_res = client.post(
        f"/api/v1/assessments/assignments/{assign_id}/submit",
        headers=headers,
        json={"code_submission": "def summarize_expenses(lines): return {}"},
    )
    assert sub_res.status_code == 201
    assert sub_res.json()["status"] == "submitted"

    # Start and submit quiz with correct answers looked up from DB in test
    start_res = client.post(f"/api/v1/assessments/quizzes/{quiz['id']}/start", headers=headers)
    assert start_res.status_code == 201
    attempt_id = start_res.json()["attempt_id"]

    with SessionLocal() as db:
        from uuid import UUID

        q_rows = db.query(QuizQuestion).filter(QuizQuestion.quiz_id == UUID(quiz["id"])).all()
        answer_map = {str(q.id): list(q.correct_options) for q in q_rows}

    submit_res = client.post(
        f"/api/v1/assessments/quizzes/{quiz['id']}/submit",
        headers=headers,
        json={"attempt_id": attempt_id, "answers": answer_map},
    )
    assert submit_res.status_code == 200
    body = submit_res.json()
    assert body["attempt"]["score_percentage"] == 100.0
    assert body["attempt"]["passed"] is True
    assert all(r["is_correct"] for r in body["question_results"])
