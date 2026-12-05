from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.ai.gemini_service import GeminiAIService
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.ai import (
    AIConversationDetailResponse,
    AIConversationSummary,
    AIStatusResponse,
    ChatRequest,
    ChatResponse,
    EvaluateAnswerRequest,
    EvaluateAnswerResponse,
    GenerateLessonRequest,
    GenerateLessonResponse,
    GenerateRoadmapRequest,
    RoadmapResponse,
    UpdateRecommendationRequest,
    UpdateRoadmapRequest,
)
from app.services import ai_service

router = APIRouter(prefix="/ai", tags=["AI Learning Assistant"])


def get_gemini_service(settings: Settings = Depends(get_settings)) -> GeminiAIService:
    """Dependency returning server-side GeminiAIService (overridable in tests)."""
    return GeminiAIService(settings)


@router.get("/status", response_model=AIStatusResponse)
def read_ai_status(
    _current_user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> AIStatusResponse:
    """Check whether Gemini API is configured on the backend."""
    return ai_service.get_ai_status(settings)


@router.post("/chat", response_model=ChatResponse)
@limiter.limit("20/minute")
def chat_with_assistant(
    request: Request,  # noqa: ARG001 - required by slowapi limiter
    payload: ChatRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    ai_client: GeminiAIService = Depends(get_gemini_service),
) -> ChatResponse:
    """Send a tutoring message and persist conversation history."""
    return ai_service.chat_with_tutor(db, current_user, payload, ai_client)


@router.get("/conversations", response_model=list[AIConversationSummary])
def list_my_conversations(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AIConversationSummary]:
    """List conversations owned by the authenticated student."""
    return ai_service.list_conversations(db, current_user)


@router.get("/conversations/{conversation_id}", response_model=AIConversationDetailResponse)
def get_my_conversation(
    conversation_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIConversationDetailResponse:
    """Fetch a single conversation owned by the authenticated student."""
    return ai_service.get_conversation_detail(db, current_user, conversation_id)


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_my_conversation(
    conversation_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a conversation owned by the authenticated student."""
    ai_service.delete_conversation(db, current_user, conversation_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/roadmaps/generate",
    response_model=RoadmapResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
def generate_personalized_roadmap(
    request: Request,  # noqa: ARG001 - required by slowapi limiter
    payload: GenerateRoadmapRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    ai_client: GeminiAIService = Depends(get_gemini_service),
) -> RoadmapResponse:
    """Generate and persist a personalized multi-module roadmap using Gemini."""
    return ai_service.generate_roadmap(db, current_user, payload, ai_client)


@router.get("/roadmaps", response_model=list[RoadmapResponse])
def list_my_roadmaps(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RoadmapResponse]:
    """List roadmaps belonging to the authenticated student."""
    return ai_service.list_roadmaps(db, current_user)


@router.get("/roadmaps/{roadmap_id}", response_model=RoadmapResponse)
def get_my_roadmap(
    roadmap_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoadmapResponse:
    """Fetch details of one student-owned roadmap."""
    return ai_service.get_roadmap_detail(db, current_user, roadmap_id)


@router.patch("/roadmaps/{roadmap_id}", response_model=RoadmapResponse)
def update_my_roadmap(
    roadmap_id: UUID,
    payload: UpdateRoadmapRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoadmapResponse:
    """Pause/resume a roadmap or mark a validated lesson complete."""
    return ai_service.update_roadmap(db, current_user, roadmap_id, payload)


@router.post("/lessons/generate", response_model=GenerateLessonResponse)
@limiter.limit("15/minute")
def generate_interactive_lesson(
    request: Request,  # noqa: ARG001 - required by slowapi limiter
    payload: GenerateLessonRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    ai_client: GeminiAIService = Depends(get_gemini_service),
) -> GenerateLessonResponse:
    """Generate a structured interactive lesson using Gemini."""
    return ai_service.generate_lesson(db, current_user, payload, ai_client)


@router.post("/evaluate-answer", response_model=EvaluateAnswerResponse)
@limiter.limit("20/minute")
def evaluate_student_answer(
    request: Request,  # noqa: ARG001 - required by slowapi limiter
    payload: EvaluateAnswerRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
    ai_client: GeminiAIService = Depends(get_gemini_service),
) -> EvaluateAnswerResponse:
    """Evaluate a student's answer or code conceptually using Gemini."""
    return ai_service.evaluate_answer(db, current_user, payload, ai_client)


@router.patch("/recommendations/{rec_id}")
def update_recommendation(
    rec_id: UUID,
    payload: UpdateRecommendationRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Dismiss or mark a recommendation completed."""
    return ai_service.update_recommendation_status(db, current_user, rec_id, payload)
