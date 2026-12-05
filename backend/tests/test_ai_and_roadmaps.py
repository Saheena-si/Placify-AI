from datetime import datetime, timedelta, timezone
from typing import Generator
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.ai.gemini_service import AIUpstreamError, GeminiAIService
from app.api.v1.endpoints.ai import get_gemini_service
from app.core.config import Settings, get_settings
from app.core.database import Base, get_db
from app.core.rate_limit import limiter
from app.main import app
from app.models.ai import (  # noqa: F401
    AIConversation,
    AIMessage,
    LearningRecommendation,
    LearningRoadmap,
    LearningWeakTopic,
    RoadmapLesson,
    RoadmapModule,
)
from app.models.dashboard import StudentActivity, StudySession  # noqa: F401
from app.models.user import Profile, UserRole  # noqa: F401
from app.schemas.ai import (
    GeneratedLessonSpec,
    GeneratedModuleSpec,
    GeneratedRoadmapSpec,
    StructuredEvaluationPayload,
    StructuredLessonPayload,
)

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


class MockGeminiAIService(GeminiAIService):
    """Explicit test mock replacing outbound Google Gemini HTTP calls in unit tests."""

    def __init__(self, settings: Settings, fail_with: AIUpstreamError | None = None) -> None:
        super().__init__(settings)
        self.fail_with = fail_with

    def generate_tutor_reply(self, student_name, history, user_message, verified_context):  # type: ignore[override]
        if self.fail_with:
            raise self.fail_with
        return f"[Test Mock Tutor] Hi {student_name}, let's break down: {user_message}"

    def generate_roadmap(  # type: ignore[override]
        self, learning_goal, knowledge_level, preferred_language, weekly_hours, additional_notes=None
    ):
        if self.fail_with:
            raise self.fail_with
        return GeneratedRoadmapSpec(
            title=f"{learning_goal} Roadmap",
            learning_goal=learning_goal,
            description="Structured learning path.",
            difficulty=knowledge_level,
            estimated_duration="6 weeks",
            required_skills=[preferred_language, "Problem Solving"],
            prerequisites=["Basic logic"],
            modules=[
                GeneratedModuleSpec(
                    title="Module 1: Foundations",
                    description="Core syntax and complexity.",
                    estimated_duration="2 weeks",
                    topics=["Variables", "Loops"],
                    resources=["Official Docs"],
                    lessons=[
                        GeneratedLessonSpec(
                            title="Lesson 1: Variables", topic="Variables", estimated_duration="20 mins"
                        ),
                        GeneratedLessonSpec(
                            title="Lesson 2: Loops", topic="Loops", estimated_duration="25 mins"
                        ),
                    ],
                )
            ],
        )

    def generate_lesson(  # type: ignore[override]
        self, topic, learning_level, preferred_language, weak_topics, completed_topics
    ):
        if self.fail_with:
            raise self.fail_with
        return StructuredLessonPayload(
            topic_introduction=f"Intro to {topic}",
            simple_explanation=f"{topic} explained simply for {learning_level}.",
            real_world_example="Shopping cart item lookup.",
            code_example="nums = [1, 2, 3]\nprint(sum(nums))",
            line_by_line_explanation=["Line 1 defines list", "Line 2 prints sum"],
            dry_run="nums=[1,2,3] -> sum is 6",
            practice_question=f"Explain time complexity of {topic}.",
            next_lesson_recommendation="Arrays & Hashing",
        )

    def evaluate_answer(  # type: ignore[override]
        self, topic, question, student_answer, preferred_language
    ):
        if self.fail_with:
            raise self.fail_with
        passed = "O(" in student_answer or len(student_answer) > 25
        return StructuredEvaluationPayload(
            score=85 if passed else 45,
            passed=passed,
            correctness_summary="Accurate complexity reasoning" if passed else "Missing Big-O details",
            explanation_quality="Clear" if passed else "Incomplete",
            understanding_level="Good" if passed else "Needs Practice",
            missing_concepts=[] if passed else ["Time complexity notation"],
            weak_areas=[] if passed else [topic],
            constructive_feedback="Great job!" if passed else "Review time complexity basics.",
            suggested_improvement="Mention worst-case bounds.",
            revision_recommendation=f"Revise {topic}" if not passed else "Move to next topic.",
        )


@pytest.fixture()
def ai_client() -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    limiter.reset()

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
            gemini_api_key="test-mock-key-not-real",
        )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = override_settings
    app.dependency_overrides[get_gemini_service] = lambda: MockGeminiAIService(override_settings())

    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_ai_requires_authentication_and_missing_key_handled(ai_client) -> None:
    client, _ = ai_client
    assert client.get("/api/v1/ai/status").status_code == 401
    assert client.post("/api/v1/ai/chat", json={"message": "Hi"}).status_code == 401

    student_headers = {"Authorization": f"Bearer {_make_token(str(uuid4()))}"}
    # Test real GeminiAIService behavior when GEMINI_API_KEY is missing
    unconfigured_settings = Settings(
        supabase_jwt_secret=TEST_JWT_SECRET,
        database_url="sqlite:///:memory:",
        gemini_api_key="",
    )
    app.dependency_overrides[get_settings] = lambda: unconfigured_settings
    app.dependency_overrides[get_gemini_service] = lambda: GeminiAIService(unconfigured_settings)

    status_res = client.get("/api/v1/ai/status", headers=student_headers)
    assert status_res.status_code == 200
    assert status_res.json()["configured"] is False

    chat_res = client.post(
        "/api/v1/ai/chat",
        headers=student_headers,
        json={"message": "Teach me Python"},
    )
    assert chat_res.status_code == 503
    assert "GEMINI_API_KEY" in chat_res.json()["detail"]


def test_ai_upstream_quota_error_handled(ai_client) -> None:
    client, _ = ai_client
    headers = {"Authorization": f"Bearer {_make_token(str(uuid4()))}"}
    app.dependency_overrides[get_gemini_service] = lambda: MockGeminiAIService(
        Settings(gemini_api_key="x"),
        fail_with=AIUpstreamError("Gemini quota limit reached", status_code=429),
    )

    res = client.post("/api/v1/ai/chat", headers=headers, json={"message": "Hello"})
    assert res.status_code == 429


def test_ai_conversation_persistence_ownership_and_delete(ai_client) -> None:
    client, _ = ai_client
    headers_a = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'a@college.edu')}"}
    headers_b = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'b@college.edu')}"}

    chat1 = client.post(
        "/api/v1/ai/chat",
        headers=headers_a,
        json={"message": "I want to learn DSA using Python."},
    )
    assert chat1.status_code == 200
    convo_id = chat1.json()["conversation"]["id"]

    # Continue same conversation
    chat2 = client.post(
        "/api/v1/ai/chat",
        headers=headers_a,
        json={"conversation_id": convo_id, "message": "I am a beginner."},
    )
    assert chat2.status_code == 200

    detail_a = client.get(f"/api/v1/ai/conversations/{convo_id}", headers=headers_a)
    assert detail_a.status_code == 200
    assert len(detail_a.json()["messages"]) == 4

    # Student B cannot read or delete Student A's conversation
    assert client.get(f"/api/v1/ai/conversations/{convo_id}", headers=headers_b).status_code == 404
    assert (
        client.delete(f"/api/v1/ai/conversations/{convo_id}", headers=headers_b).status_code
        == 404
    )

    assert (
        client.delete(f"/api/v1/ai/conversations/{convo_id}", headers=headers_a).status_code
        == 204
    )
    assert client.get(f"/api/v1/ai/conversations/{convo_id}", headers=headers_a).status_code == 404


def test_roadmap_generation_lesson_evaluation_and_dashboard_sync(ai_client) -> None:
    client, _ = ai_client
    headers = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'learner@college.edu')}"}

    rm_res = client.post(
        "/api/v1/ai/roadmaps/generate",
        headers=headers,
        json={
            "learning_goal": "Python Developer",
            "knowledge_level": "beginner",
            "preferred_language": "Python",
            "weekly_hours": "8 hours/week",
        },
    )
    assert rm_res.status_code == 201
    roadmap = rm_res.json()
    roadmap_id = roadmap["id"]
    lesson_1_id = roadmap["modules"][0]["lessons"][0]["id"]

    # Pause and resume roadmap
    paused = client.patch(
        f"/api/v1/ai/roadmaps/{roadmap_id}",
        headers=headers,
        json={"status": "paused"},
    )
    assert paused.status_code == 200
    assert paused.json()["status"] == "paused"

    resumed = client.patch(
        f"/api/v1/ai/roadmaps/{roadmap_id}",
        headers=headers,
        json={"status": "active"},
    )
    assert resumed.status_code == 200
    assert resumed.json()["status"] == "active"

    # Generate lesson attached to roadmap_lesson_id
    lesson_res = client.post(
        "/api/v1/ai/lessons/generate",
        headers=headers,
        json={
            "topic": "Variables",
            "learning_level": "beginner",
            "preferred_language": "Python",
            "roadmap_lesson_id": lesson_1_id,
        },
    )
    assert lesson_res.status_code == 200
    assert lesson_res.json()["lesson"]["practice_question"]

    # Failing answer does NOT mark lesson complete, records weak topic & recommendation
    fail_eval = client.post(
        "/api/v1/ai/evaluate-answer",
        headers=headers,
        json={
            "topic": "Variables",
            "question": "Explain complexity",
            "student_answer": "idk",
            "preferred_language": "Python",
            "roadmap_lesson_id": lesson_1_id,
        },
    )
    assert fail_eval.status_code == 200
    assert fail_eval.json()["evaluation"]["passed"] is False
    assert fail_eval.json()["lesson_marked_completed"] is False
    assert "Variables" in fail_eval.json()["updated_weak_topics"]

    # Passing answer marks lesson complete and updates roadmap progress to 50% (1/2 lessons)
    pass_eval = client.post(
        "/api/v1/ai/evaluate-answer",
        headers=headers,
        json={
            "topic": "Variables",
            "question": "Explain complexity",
            "student_answer": "Variable assignment takes O(1) constant time and O(1) space.",
            "preferred_language": "Python",
            "roadmap_lesson_id": lesson_1_id,
        },
    )
    assert pass_eval.status_code == 200
    assert pass_eval.json()["evaluation"]["passed"] is True
    assert pass_eval.json()["lesson_marked_completed"] is True

    updated_rm = client.get(f"/api/v1/ai/roadmaps/{roadmap_id}", headers=headers).json()
    assert updated_rm["progress_percentage"] == 50.0

    # Dashboard overview reflects active roadmap progress
    ov = client.get("/api/v1/dashboard/overview", headers=headers).json()
    assert ov["active_roadmap"]["id"] == roadmap_id
    assert ov["active_roadmap"]["progress_percentage"] == 50.0


def test_ai_chat_rate_limiting_enforced(ai_client) -> None:
    client, _ = ai_client
    headers = {"Authorization": f"Bearer {_make_token(str(uuid4()), 'rate@college.edu')}"}

    statuses = []
    for i in range(21):
        res = client.post(
            "/api/v1/ai/chat",
            headers=headers,
            json={"message": f"Question {i}"},
        )
        statuses.append(res.status_code)

    assert 429 in statuses
