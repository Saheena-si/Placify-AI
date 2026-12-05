from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ai.gemini_service import (
    AIConfigurationError,
    AIUpstreamError,
    GeminiAIService,
    is_gemini_configured,
)
from app.core.config import Settings
from app.core.security import AuthenticatedUser
from app.repositories import ai_repository, dashboard_repository
from app.schemas.ai import (
    AIConversationDetailResponse,
    AIConversationSummary,
    AIMessageResponse,
    AIStatusResponse,
    ChatRequest,
    ChatResponse,
    EvaluateAnswerRequest,
    EvaluateAnswerResponse,
    GenerateLessonRequest,
    GenerateLessonResponse,
    GenerateRoadmapRequest,
    RoadmapLessonResponse,
    RoadmapModuleResponse,
    RoadmapResponse,
    UpdateRecommendationRequest,
    UpdateRoadmapRequest,
)
from app.services import profile_service


def _to_convo_summary(convo) -> AIConversationSummary:
    return AIConversationSummary(
        id=convo.id,
        title=convo.title,
        learning_goal=convo.learning_goal,
        knowledge_level=convo.knowledge_level,
        preferred_language=convo.preferred_language,
        weekly_hours=convo.weekly_hours,
        created_at=convo.created_at,
        updated_at=convo.updated_at,
    )


def _to_message_response(msg) -> AIMessageResponse:
    return AIMessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        role=msg.role,
        content=msg.content,
        message_type=msg.message_type,
        structured_payload=msg.structured_payload,
        created_at=msg.created_at,
    )


def _to_roadmap_response(db: Session, roadmap, student_id: UUID) -> RoadmapResponse:
    mod_lessons = ai_repository.get_roadmap_modules_and_lessons(db, roadmap.id, student_id)
    modules_resp: list[RoadmapModuleResponse] = []
    for mod, lessons in mod_lessons:
        modules_resp.append(
            RoadmapModuleResponse(
                id=mod.id,
                title=mod.title,
                description=mod.description,
                topics=[str(t) for t in (mod.topics or [])],
                resources=[str(r) for r in (mod.resources or [])],
                estimated_duration=mod.estimated_duration,
                order_index=mod.order_index,
                status=mod.status,
                lessons=[
                    RoadmapLessonResponse(
                        id=lesson.id,
                        module_id=lesson.module_id,
                        title=lesson.title,
                        topic=lesson.topic,
                        difficulty=lesson.difficulty,
                        estimated_duration=lesson.estimated_duration,
                        lesson_content=lesson.lesson_content,
                        order_index=lesson.order_index,
                        is_completed=lesson.is_completed,
                        completed_at=lesson.completed_at,
                    )
                    for lesson in lessons
                ],
            )
        )
    return RoadmapResponse(
        id=roadmap.id,
        title=roadmap.title,
        learning_goal=roadmap.learning_goal,
        description=roadmap.description,
        difficulty=roadmap.difficulty,
        estimated_duration=roadmap.estimated_duration,
        required_skills=[str(s) for s in (roadmap.required_skills or [])],
        prerequisites=[str(p) for p in (roadmap.prerequisites or [])],
        status=roadmap.status,
        progress_percentage=float(roadmap.progress_percentage),
        created_at=roadmap.created_at,
        updated_at=roadmap.updated_at,
        modules=modules_resp,
    )


def _handle_ai_call(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except AIConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except AIUpstreamError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc


def get_ai_status(settings: Settings) -> AIStatusResponse:
    configured = is_gemini_configured(settings)
    model = settings.gemini_model or "gemini-2.5-flash"
    if configured:
        return AIStatusResponse(
            configured=True,
            model=model,
            message=f"Google Gemini ({model}) is configured on the backend.",
        )
    return AIStatusResponse(
        configured=False,
        model=model,
        message=(
            "GEMINI_API_KEY is not configured in backend/.env. Add a valid Google Gemini API key "
            "and restart the FastAPI backend to enable live AI tutoring."
        ),
    )


def chat_with_tutor(
    db: Session,
    current_user: AuthenticatedUser,
    payload: ChatRequest,
    ai_client: GeminiAIService,
) -> ChatResponse:
    profile = profile_service.get_or_create_student_profile(db, current_user)

    if payload.conversation_id is not None:
        convo = ai_repository.get_conversation_for_student(
            db, payload.conversation_id, current_user.user_id
        )
        if convo is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found.",
            )
    else:
        title_preview = payload.message.strip().splitlines()[0][:60] or "New Learning Session"
        convo = ai_repository.create_conversation(db, current_user.user_id, title=title_preview)

    prior_messages = ai_repository.list_messages_for_conversation(
        db, convo.id, current_user.user_id
    )
    history = [{"role": m.role, "content": m.content} for m in prior_messages]

    weak_topics = [w.topic for w in ai_repository.list_weak_topics(db, current_user.user_id)]
    completed_topics = ai_repository.list_completed_lesson_topics(db, current_user.user_id)
    active_roadmap = ai_repository.get_active_roadmap_summary(db, current_user.user_id)

    verified_context = {
        "completed_topics": completed_topics[:20],
        "weak_topics": weak_topics[:10],
        "active_roadmap": active_roadmap.model_dump(mode="json") if active_roadmap else None,
        "conversation_goal": convo.learning_goal,
        "knowledge_level": convo.knowledge_level,
        "preferred_language": convo.preferred_language,
        "weekly_hours": convo.weekly_hours,
    }

    reply_text = _handle_ai_call(
        ai_client.generate_tutor_reply,
        student_name=profile.full_name,
        history=history,
        user_message=payload.message.strip(),
        verified_context=verified_context,
    )

    user_msg = ai_repository.add_message(
        db=db,
        conversation=convo,
        student_id=current_user.user_id,
        role="user",
        content=payload.message.strip(),
        message_type="chat",
    )
    assistant_msg = ai_repository.add_message(
        db=db,
        conversation=convo,
        student_id=current_user.user_id,
        role="assistant",
        content=reply_text,
        message_type="chat",
    )

    return ChatResponse(
        conversation=_to_convo_summary(convo),
        user_message=_to_message_response(user_msg),
        assistant_message=_to_message_response(assistant_msg),
    )


def list_conversations(
    db: Session, current_user: AuthenticatedUser
) -> list[AIConversationSummary]:
    rows = ai_repository.list_conversations(db, current_user.user_id)
    return [_to_convo_summary(r) for r in rows]


def get_conversation_detail(
    db: Session, current_user: AuthenticatedUser, conversation_id: UUID
) -> AIConversationDetailResponse:
    convo = ai_repository.get_conversation_for_student(
        db, conversation_id, current_user.user_id
    )
    if convo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    msgs = ai_repository.list_messages_for_conversation(db, convo.id, current_user.user_id)
    summary = _to_convo_summary(convo)
    return AIConversationDetailResponse(
        **summary.model_dump(),
        messages=[_to_message_response(m) for m in msgs],
    )


def delete_conversation(
    db: Session, current_user: AuthenticatedUser, conversation_id: UUID
) -> None:
    convo = ai_repository.get_conversation_for_student(
        db, conversation_id, current_user.user_id
    )
    if convo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    ai_repository.delete_conversation(db, convo)


def generate_roadmap(
    db: Session,
    current_user: AuthenticatedUser,
    payload: GenerateRoadmapRequest,
    ai_client: GeminiAIService,
) -> RoadmapResponse:
    profile_service.get_or_create_student_profile(db, current_user)

    existing = None
    if payload.regenerate_roadmap_id is not None:
        existing = ai_repository.get_roadmap_for_student(
            db, payload.regenerate_roadmap_id, current_user.user_id
        )
        if existing is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Roadmap to regenerate was not found.",
            )

    spec = _handle_ai_call(
        ai_client.generate_roadmap,
        learning_goal=payload.learning_goal.strip(),
        knowledge_level=payload.knowledge_level,
        preferred_language=payload.preferred_language.strip(),
        weekly_hours=payload.weekly_hours.strip(),
        additional_notes=payload.additional_notes,
    )

    roadmap = ai_repository.create_or_replace_roadmap(
        db=db,
        student_id=current_user.user_id,
        spec=spec,
        existing_roadmap=existing,
    )
    return _to_roadmap_response(db, roadmap, current_user.user_id)


def list_roadmaps(db: Session, current_user: AuthenticatedUser) -> list[RoadmapResponse]:
    rows = ai_repository.list_roadmaps(db, current_user.user_id)
    return [_to_roadmap_response(db, row, current_user.user_id) for row in rows]


def get_roadmap_detail(
    db: Session, current_user: AuthenticatedUser, roadmap_id: UUID
) -> RoadmapResponse:
    roadmap = ai_repository.get_roadmap_for_student(db, roadmap_id, current_user.user_id)
    if roadmap is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Roadmap not found.")
    return _to_roadmap_response(db, roadmap, current_user.user_id)


def update_roadmap(
    db: Session,
    current_user: AuthenticatedUser,
    roadmap_id: UUID,
    payload: UpdateRoadmapRequest,
) -> RoadmapResponse:
    roadmap = ai_repository.get_roadmap_for_student(db, roadmap_id, current_user.user_id)
    if roadmap is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Roadmap not found.")

    if payload.status is not None:
        roadmap.status = payload.status
        db.add(roadmap)
        db.commit()
        db.refresh(roadmap)

    if payload.complete_lesson_id is not None:
        lesson = ai_repository.get_roadmap_lesson_for_student(
            db, payload.complete_lesson_id, current_user.user_id
        )
        if lesson is None or lesson.roadmap_id != roadmap.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Roadmap lesson not found.",
            )
        if not lesson.is_completed:
            lesson.is_completed = True
            lesson.completed_at = datetime.now(timezone.utc)
            db.add(lesson)
            dashboard_repository.record_student_activity(
                db=db,
                student_id=current_user.user_id,
                activity_type="lesson_completed",
                title=f"Completed roadmap lesson: {lesson.title}",
                description=f"Topic: {lesson.topic}",
                entity_type="roadmap_lesson",
                entity_id=lesson.id,
            )
            db.commit()
        roadmap = ai_repository.recalculate_roadmap_progress(
            db, roadmap, current_user.user_id
        )

    return _to_roadmap_response(db, roadmap, current_user.user_id)


def generate_lesson(
    db: Session,
    current_user: AuthenticatedUser,
    payload: GenerateLessonRequest,
    ai_client: GeminiAIService,
) -> GenerateLessonResponse:
    profile_service.get_or_create_student_profile(db, current_user)

    roadmap_lesson = None
    if payload.roadmap_lesson_id is not None:
        roadmap_lesson = ai_repository.get_roadmap_lesson_for_student(
            db, payload.roadmap_lesson_id, current_user.user_id
        )
        if roadmap_lesson is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Roadmap lesson not found.",
            )

    weak_topics = [w.topic for w in ai_repository.list_weak_topics(db, current_user.user_id)]
    completed_topics = ai_repository.list_completed_lesson_topics(db, current_user.user_id)

    lesson_payload = _handle_ai_call(
        ai_client.generate_lesson,
        topic=payload.topic.strip(),
        learning_level=payload.learning_level,
        preferred_language=payload.preferred_language.strip(),
        weak_topics=weak_topics,
        completed_topics=completed_topics,
    )

    if roadmap_lesson is not None:
        roadmap_lesson.lesson_content = lesson_payload.model_dump()
        db.add(roadmap_lesson)
        db.commit()

    if payload.conversation_id is not None:
        convo = ai_repository.get_conversation_for_student(
            db, payload.conversation_id, current_user.user_id
        )
        if convo is not None:
            ai_repository.add_message(
                db=db,
                conversation=convo,
                student_id=current_user.user_id,
                role="assistant",
                content=f"Interactive Lesson: {payload.topic}\n\n{lesson_payload.simple_explanation}",
                message_type="lesson",
                structured_payload=lesson_payload.model_dump(),
            )

    return GenerateLessonResponse(
        topic=payload.topic.strip(),
        learning_level=payload.learning_level,
        preferred_language=payload.preferred_language.strip(),
        lesson=lesson_payload,
        roadmap_lesson_id=payload.roadmap_lesson_id,
    )


def evaluate_answer(
    db: Session,
    current_user: AuthenticatedUser,
    payload: EvaluateAnswerRequest,
    ai_client: GeminiAIService,
) -> EvaluateAnswerResponse:
    profile_service.get_or_create_student_profile(db, current_user)

    evaluation = _handle_ai_call(
        ai_client.evaluate_answer,
        topic=payload.topic.strip(),
        question=payload.question.strip(),
        student_answer=payload.student_answer.strip(),
        preferred_language=payload.preferred_language.strip(),
    )

    updated_weak: list[str] = []
    if not evaluation.passed:
        weak_targets = evaluation.weak_areas or [payload.topic.strip()]
        for weak in weak_targets[:3]:
            ai_repository.upsert_weak_topic(
                db=db,
                student_id=current_user.user_id,
                topic=weak,
                reason=evaluation.revision_recommendation,
            )
            updated_weak.append(weak)
        ai_repository.create_recommendation(
            db=db,
            student_id=current_user.user_id,
            title=f"Revise {payload.topic.strip()}",
            description=evaluation.revision_recommendation,
            recommendation_type="revision",
            target_route="/ai-assistant",
        )
    else:
        ai_repository.resolve_weak_topic(db, current_user.user_id, payload.topic.strip())

    lesson_completed = False
    if payload.roadmap_lesson_id is not None and evaluation.passed:
        lesson = ai_repository.get_roadmap_lesson_for_student(
            db, payload.roadmap_lesson_id, current_user.user_id
        )
        if lesson is not None:
            if not lesson.is_completed:
                lesson.is_completed = True
                lesson.completed_at = datetime.now(timezone.utc)
                db.add(lesson)
                db.commit()
            roadmap = ai_repository.get_roadmap_for_student(
                db, lesson.roadmap_id, current_user.user_id
            )
            if roadmap is not None:
                ai_repository.recalculate_roadmap_progress(db, roadmap, current_user.user_id)
            lesson_completed = True

    dashboard_repository.record_student_activity(
        db=db,
        student_id=current_user.user_id,
        activity_type="ai_practice",
        title=f"Evaluated answer on {payload.topic.strip()} ({evaluation.score}%)",
        description=evaluation.correctness_summary,
        commit=True,
    )

    if payload.conversation_id is not None:
        convo = ai_repository.get_conversation_for_student(
            db, payload.conversation_id, current_user.user_id
        )
        if convo is not None:
            ai_repository.add_message(
                db=db,
                conversation=convo,
                student_id=current_user.user_id,
                role="assistant",
                content=(
                    f"Evaluation ({evaluation.score}/100): {evaluation.constructive_feedback}"
                ),
                message_type="evaluation",
                structured_payload=evaluation.model_dump(),
            )

    return EvaluateAnswerResponse(
        evaluation=evaluation,
        lesson_marked_completed=lesson_completed,
        updated_weak_topics=updated_weak,
    )


def update_recommendation_status(
    db: Session,
    current_user: AuthenticatedUser,
    rec_id: UUID,
    payload: UpdateRecommendationRequest,
) -> dict[str, str]:
    rec = ai_repository.get_recommendation_for_student(db, rec_id, current_user.user_id)
    if rec is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Recommendation not found.",
        )
    rec.status = payload.status
    db.add(rec)
    db.commit()
    return {"status": rec.status}
