from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.ai import (
    AIConversation,
    AIMessage,
    LearningRecommendation,
    LearningRoadmap,
    LearningWeakTopic,
    RoadmapLesson,
    RoadmapModule,
)
from app.repositories.dashboard_repository import record_student_activity
from app.schemas.ai import GeneratedRoadmapSpec
from app.schemas.dashboard import ActiveRoadmapSummary, RecommendationItem


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def list_conversations(db: Session, student_id: UUID) -> list[AIConversation]:
    stmt = (
        select(AIConversation)
        .where(AIConversation.student_id == student_id)
        .order_by(desc(AIConversation.updated_at))
    )
    return list(db.scalars(stmt).all())


def get_conversation_for_student(
    db: Session, conversation_id: UUID, student_id: UUID
) -> AIConversation | None:
    stmt = select(AIConversation).where(
        AIConversation.id == conversation_id,
        AIConversation.student_id == student_id,
    )
    return db.scalar(stmt)


def create_conversation(
    db: Session, student_id: UUID, title: str
) -> AIConversation:
    convo = AIConversation(student_id=student_id, title=title[:200])
    db.add(convo)
    db.commit()
    db.refresh(convo)
    return convo


def list_messages_for_conversation(
    db: Session, conversation_id: UUID, student_id: UUID
) -> list[AIMessage]:
    stmt = (
        select(AIMessage)
        .where(
            AIMessage.conversation_id == conversation_id,
            AIMessage.student_id == student_id,
        )
        .order_by(AIMessage.created_at.asc())
    )
    return list(db.scalars(stmt).all())


def add_message(
    db: Session,
    conversation: AIConversation,
    student_id: UUID,
    role: str,
    content: str,
    message_type: str = "chat",
    structured_payload: dict[str, Any] | None = None,
) -> AIMessage:
    msg = AIMessage(
        conversation_id=conversation.id,
        student_id=student_id,
        role=role,
        content=content,
        message_type=message_type,
        structured_payload=structured_payload,
    )
    conversation.updated_at = _utcnow()
    db.add(msg)
    db.add(conversation)
    db.commit()
    db.refresh(msg)
    return msg


def delete_conversation(db: Session, conversation: AIConversation) -> None:
    db.delete(conversation)
    db.commit()


def list_weak_topics(db: Session, student_id: UUID) -> list[LearningWeakTopic]:
    stmt = (
        select(LearningWeakTopic)
        .where(
            LearningWeakTopic.student_id == student_id,
            LearningWeakTopic.status == "needs_revision",
        )
        .order_by(desc(LearningWeakTopic.last_evaluated_at))
    )
    return list(db.scalars(stmt).all())


def upsert_weak_topic(
    db: Session, student_id: UUID, topic: str, reason: str
) -> LearningWeakTopic:
    existing = db.scalar(
        select(LearningWeakTopic).where(
            LearningWeakTopic.student_id == student_id,
            LearningWeakTopic.topic == topic[:200],
        )
    )
    if existing:
        existing.reason = reason
        existing.mistake_count += 1
        existing.status = "needs_revision"
        existing.last_evaluated_at = _utcnow()
        db.add(existing)
        db.commit()
        db.refresh(existing)
        return existing

    item = LearningWeakTopic(
        student_id=student_id,
        topic=topic[:200],
        reason=reason,
        mistake_count=1,
        status="needs_revision",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def resolve_weak_topic(db: Session, student_id: UUID, topic: str) -> None:
    existing = db.scalar(
        select(LearningWeakTopic).where(
            LearningWeakTopic.student_id == student_id,
            LearningWeakTopic.topic == topic[:200],
        )
    )
    if existing:
        existing.status = "resolved"
        existing.last_evaluated_at = _utcnow()
        db.add(existing)
        db.commit()


def list_completed_lesson_topics(db: Session, student_id: UUID) -> list[str]:
    stmt = (
        select(RoadmapLesson.topic)
        .where(
            RoadmapLesson.student_id == student_id,
            RoadmapLesson.is_completed.is_(True),
        )
        .order_by(desc(RoadmapLesson.completed_at))
    )
    return list(db.scalars(stmt).all())


def create_or_replace_roadmap(
    db: Session,
    student_id: UUID,
    spec: GeneratedRoadmapSpec,
    existing_roadmap: LearningRoadmap | None = None,
) -> LearningRoadmap:
    if existing_roadmap is not None:
        # Remove old modules (cascades to lessons) when regenerating
        old_modules = list(
            db.scalars(
                select(RoadmapModule).where(RoadmapModule.roadmap_id == existing_roadmap.id)
            ).all()
        )
        for mod in old_modules:
            db.delete(mod)
        db.flush()

        roadmap = existing_roadmap
        roadmap.title = spec.title[:220]
        roadmap.learning_goal = spec.learning_goal[:220]
        roadmap.description = spec.description
        roadmap.difficulty = spec.difficulty
        roadmap.estimated_duration = spec.estimated_duration
        roadmap.required_skills = spec.required_skills
        roadmap.prerequisites = spec.prerequisites
        roadmap.status = "active"
        roadmap.progress_percentage = 0.0
        roadmap.updated_at = _utcnow()
        activity_type = "roadmap_updated"
        activity_title = f"Regenerated roadmap: {roadmap.title}"
    else:
        roadmap = LearningRoadmap(
            student_id=student_id,
            title=spec.title[:220],
            learning_goal=spec.learning_goal[:220],
            description=spec.description,
            difficulty=spec.difficulty,
            estimated_duration=spec.estimated_duration,
            required_skills=spec.required_skills,
            prerequisites=spec.prerequisites,
            status="active",
            progress_percentage=0.0,
        )
        db.add(roadmap)
        db.flush()
        activity_type = "roadmap_created"
        activity_title = f"Created roadmap: {roadmap.title}"

    for mod_idx, mod_spec in enumerate(spec.modules):
        module = RoadmapModule(
            roadmap_id=roadmap.id,
            student_id=student_id,
            title=mod_spec.title[:220],
            description=mod_spec.description,
            topics=mod_spec.topics,
            resources=mod_spec.resources,
            estimated_duration=mod_spec.estimated_duration,
            order_index=mod_idx,
            status="not_started",
        )
        db.add(module)
        db.flush()

        lessons_to_create = mod_spec.lessons or []
        for lesson_idx, lesson_spec in enumerate(lessons_to_create):
            db.add(
                RoadmapLesson(
                    module_id=module.id,
                    roadmap_id=roadmap.id,
                    student_id=student_id,
                    title=lesson_spec.title[:220],
                    topic=lesson_spec.topic[:220],
                    difficulty=spec.difficulty,
                    estimated_duration=lesson_spec.estimated_duration,
                    order_index=lesson_idx,
                    is_completed=False,
                )
            )

    record_student_activity(
        db=db,
        student_id=student_id,
        activity_type=activity_type,
        title=activity_title,
        description=f"Goal: {roadmap.learning_goal}",
        entity_type="learning_roadmap",
        entity_id=roadmap.id,
        commit=False,
    )

    db.add(
        LearningRecommendation(
            student_id=student_id,
            title=f"Start {roadmap.title}",
            description=f"Begin Module 1 of your {roadmap.learning_goal} roadmap.",
            recommendation_type="roadmap",
            target_route=f"/roadmaps?selected={roadmap.id}",
            status="active",
        )
    )

    db.commit()
    db.refresh(roadmap)
    return roadmap


def list_roadmaps(db: Session, student_id: UUID) -> list[LearningRoadmap]:
    stmt = (
        select(LearningRoadmap)
        .where(LearningRoadmap.student_id == student_id)
        .order_by(desc(LearningRoadmap.updated_at))
    )
    return list(db.scalars(stmt).all())


def get_roadmap_for_student(
    db: Session, roadmap_id: UUID, student_id: UUID
) -> LearningRoadmap | None:
    return db.scalar(
        select(LearningRoadmap).where(
            LearningRoadmap.id == roadmap_id,
            LearningRoadmap.student_id == student_id,
        )
    )


def get_roadmap_modules_and_lessons(
    db: Session, roadmap_id: UUID, student_id: UUID
) -> list[tuple[RoadmapModule, list[RoadmapLesson]]]:
    modules = list(
        db.scalars(
            select(RoadmapModule)
            .where(
                RoadmapModule.roadmap_id == roadmap_id,
                RoadmapModule.student_id == student_id,
            )
            .order_by(RoadmapModule.order_index.asc())
        ).all()
    )
    result: list[tuple[RoadmapModule, list[RoadmapLesson]]] = []
    for mod in modules:
        lessons = list(
            db.scalars(
                select(RoadmapLesson)
                .where(
                    RoadmapLesson.module_id == mod.id,
                    RoadmapLesson.student_id == student_id,
                )
                .order_by(RoadmapLesson.order_index.asc())
            ).all()
        )
        result.append((mod, lessons))
    return result


def get_roadmap_lesson_for_student(
    db: Session, lesson_id: UUID, student_id: UUID
) -> RoadmapLesson | None:
    return db.scalar(
        select(RoadmapLesson).where(
            RoadmapLesson.id == lesson_id,
            RoadmapLesson.student_id == student_id,
        )
    )


def recalculate_roadmap_progress(
    db: Session, roadmap: LearningRoadmap, student_id: UUID
) -> LearningRoadmap:
    mod_lessons = get_roadmap_modules_and_lessons(db, roadmap.id, student_id)
    total_lessons = 0
    completed_lessons = 0
    for mod, lessons in mod_lessons:
        mod_total = len(lessons)
        mod_done = sum(1 for lesson in lessons if lesson.is_completed)
        total_lessons += mod_total
        completed_lessons += mod_done
        if mod_total > 0 and mod_done == mod_total:
            mod.status = "completed"
        elif mod_done > 0:
            mod.status = "in_progress"
        else:
            mod.status = "not_started"
        db.add(mod)

    pct = round((completed_lessons / total_lessons) * 100.0, 2) if total_lessons > 0 else 0.0
    roadmap.progress_percentage = pct
    if total_lessons > 0 and completed_lessons == total_lessons:
        roadmap.status = "completed"
    elif roadmap.status == "completed" and completed_lessons < total_lessons:
        roadmap.status = "active"
    roadmap.updated_at = _utcnow()
    db.add(roadmap)
    db.commit()
    db.refresh(roadmap)
    return roadmap


def get_active_roadmap_summary(
    db: Session, student_id: UUID
) -> ActiveRoadmapSummary | None:
    roadmap = db.scalar(
        select(LearningRoadmap)
        .where(
            LearningRoadmap.student_id == student_id,
            LearningRoadmap.status.in_(["active", "paused"]),
        )
        .order_by(desc(LearningRoadmap.updated_at))
    )
    if roadmap is None:
        return None
    mod_lessons = get_roadmap_modules_and_lessons(db, roadmap.id, student_id)
    total_modules = len(mod_lessons)
    completed_modules = sum(1 for mod, _ in mod_lessons if mod.status == "completed")
    current_mod = next(
        (mod.title for mod, _ in mod_lessons if mod.status != "completed"),
        None,
    )
    return ActiveRoadmapSummary(
        id=roadmap.id,
        title=roadmap.title,
        learning_goal=roadmap.learning_goal,
        total_modules=total_modules,
        completed_modules=completed_modules,
        current_module=current_mod,
        progress_percentage=float(roadmap.progress_percentage),
        estimated_duration=roadmap.estimated_duration,
        status=roadmap.status,
    )


def create_recommendation(
    db: Session,
    student_id: UUID,
    title: str,
    description: str,
    recommendation_type: str,
    target_route: str | None = None,
) -> LearningRecommendation:
    rec = LearningRecommendation(
        student_id=student_id,
        title=title[:220],
        description=description,
        recommendation_type=recommendation_type,
        target_route=target_route,
        status="active",
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return rec


def list_active_recommendations(
    db: Session, student_id: UUID
) -> list[RecommendationItem]:
    rows = list(
        db.scalars(
            select(LearningRecommendation)
            .where(
                LearningRecommendation.student_id == student_id,
                LearningRecommendation.status == "active",
            )
            .order_by(desc(LearningRecommendation.created_at))
            .limit(8)
        ).all()
    )
    return [
        RecommendationItem(
            id=row.id,
            title=row.title,
            description=row.description,
            recommendation_type=row.recommendation_type,
            target_route=row.target_route,
            status=row.status,
            created_at=row.created_at,
        )
        for row in rows
    ]


def get_recommendation_for_student(
    db: Session, rec_id: UUID, student_id: UUID
) -> LearningRecommendation | None:
    return db.scalar(
        select(LearningRecommendation).where(
            LearningRecommendation.id == rec_id,
            LearningRecommendation.student_id == student_id,
        )
    )
