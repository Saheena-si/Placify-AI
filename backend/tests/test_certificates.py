from datetime import datetime, timedelta, timezone
from typing import Generator
from uuid import UUID, uuid4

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
from app.models.certificate import Certificate, CertificateAuditLog  # noqa: F401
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
def cert_client() -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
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


def test_certificate_eligibility_pdf_generation_and_public_verification(cert_client) -> None:
    client, SessionLocal = cert_client
    student_id = str(uuid4())
    other_id = str(uuid4())
    headers = {"Authorization": f"Bearer {_make_token(student_id, 'cert@college.edu')}"}
    other_headers = {"Authorization": f"Bearer {_make_token(other_id, 'other@college.edu')}"}

    courses = client.get("/api/v1/courses", params={"search": "HTML and CSS"}).json()
    html_course = next(c for c in courses if c["slug"] == "html-and-css-fundamentals")
    course_id = html_course["id"]

    assert client.post(f"/api/v1/courses/{course_id}/enroll", headers=headers).status_code == 201

    # Incomplete course must NOT receive a certificate
    premature = client.post(
        "/api/v1/certificates/generate",
        headers=headers,
        json={"course_id": course_id},
    )
    assert premature.status_code == 400

    # Complete all required lessons
    lessons = client.get(f"/api/v1/courses/{course_id}/lessons", headers=headers).json()
    for lesson in lessons:
        assert (
            client.post(
                f"/api/v1/courses/lessons/{lesson['id']}/complete", headers=headers
            ).status_code
            == 200
        )

    # Submit and approve mandatory assignment (simulated admin approval in DB)
    assess = client.get(f"/api/v1/assessments/courses/{course_id}", headers=headers).json()
    assign_id = assess["assignments"][0]["id"]
    sub = client.post(
        f"/api/v1/assessments/assignments/{assign_id}/submit",
        headers=headers,
        json={"github_url": "https://github.com/example/portfolio"},
    ).json()

    # Still blocked until assignment is approved & final quiz passed
    assert (
        client.post(
            "/api/v1/certificates/generate",
            headers=headers,
            json={"course_id": course_id},
        ).status_code
        == 400
    )

    quiz = assess["quizzes"][0]
    with SessionLocal() as db:
        sub_row = db.get(AssignmentSubmission, UUID(sub["id"]))
        assert sub_row is not None
        sub_row.status = "approved"
        sub_row.score = 95
        db.commit()
        q_rows = db.query(QuizQuestion).filter(QuizQuestion.quiz_id == UUID(quiz["id"])).all()
        answer_map = {str(q.id): list(q.correct_options) for q in q_rows}

    quiz_res = client.post(
        f"/api/v1/assessments/quizzes/{quiz['id']}/submit",
        headers=headers,
        json={"answers": answer_map},
    )
    assert quiz_res.status_code == 200
    assert quiz_res.json()["attempt"]["passed"] is True

    # Now eligible -> generate certificate
    gen_res = client.post(
        "/api/v1/certificates/generate",
        headers=headers,
        json={"course_id": course_id},
    )
    assert gen_res.status_code == 201
    cert = gen_res.json()
    assert cert["certificate_code"].startswith("PLAC-CERT-")

    # Duplicate certificate generation must be rejected (409)
    dup_res = client.post(
        "/api/v1/certificates/generate",
        headers=headers,
        json={"course_id": course_id},
    )
    assert dup_res.status_code == 409

    # Other student cannot view or download PDF
    assert client.get(f"/api/v1/certificates/{cert['id']}", headers=other_headers).status_code == 403
    assert (
        client.get(f"/api/v1/certificates/{cert['id']}/pdf", headers=other_headers).status_code
        == 403
    )

    # Owner downloads valid ReportLab PDF bytes
    pdf_res = client.get(f"/api/v1/certificates/{cert['id']}/pdf", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")

    # Public verification works without auth
    pub_res = client.get(f"/api/v1/certificates/verify/{cert['certificate_code']}")
    assert pub_res.status_code == 200
    assert pub_res.json()["status"] == "active"
    assert pub_res.json()["issuing_organization"] == "Placify AI"
