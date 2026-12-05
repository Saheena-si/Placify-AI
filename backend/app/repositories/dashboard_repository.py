from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import desc, inspect, select
from sqlalchemy.orm import Session

from app.models.dashboard import StudentActivity, StudySession


def table_exists(db: Session, table_name: str) -> bool:
    """Check whether a table exists in the connected database, cached per Session."""
    cached = db.info.get("_table_names")
    if cached is None:
        cached = set(inspect(db.connection()).get_table_names())
        db.info["_table_names"] = cached
    return table_name in cached


def list_study_sessions(db: Session, student_id: UUID) -> list[StudySession]:
    """Return all study sessions owned by the authenticated student."""
    if not table_exists(db, "study_sessions"):
        return []
    stmt = (
        select(StudySession)
        .where(StudySession.student_id == student_id)
        .order_by(desc(StudySession.session_date), desc(StudySession.created_at))
    )
    return list(db.scalars(stmt).all())


def list_study_sessions_since(
    db: Session, student_id: UUID, start_date: date
) -> list[StudySession]:
    """Return study sessions for the student on or after start_date."""
    if not table_exists(db, "study_sessions"):
        return []
    stmt = (
        select(StudySession)
        .where(
            StudySession.student_id == student_id,
            StudySession.session_date >= start_date,
        )
        .order_by(StudySession.session_date.asc())
    )
    return list(db.scalars(stmt).all())


def create_study_session(
    db: Session,
    student_id: UUID,
    topic: str,
    source_type: str,
    duration_minutes: int,
    session_date: date | None = None,
    notes: str | None = None,
) -> StudySession:
    """Persist a validated study session and log a corresponding student activity."""
    has_activities = table_exists(db, "student_activities")
    effective_date = session_date or datetime.now(timezone.utc).date()
    session = StudySession(
        student_id=student_id,
        topic=topic.strip(),
        source_type=source_type,
        duration_minutes=duration_minutes,
        session_date=effective_date,
        notes=notes.strip() if notes else None,
    )
    db.add(session)
    db.flush()

    if has_activities:
        db.add(
            StudentActivity(
                student_id=student_id,
                activity_type="study_session",
                title=f"Studied {session.topic}",
                description=f"{duration_minutes} minutes logged ({source_type.replace('_', ' ')})",
                entity_type="study_session",
                entity_id=session.id,
            )
        )

    db.commit()
    db.refresh(session)
    return session


def record_student_activity(
    db: Session,
    student_id: UUID,
    activity_type: str,
    title: str,
    description: str | None = None,
    entity_type: str | None = None,
    entity_id: UUID | None = None,
    commit: bool = False,
) -> StudentActivity | None:
    """Append an activity entry if student_activities table is available."""
    if not table_exists(db, "student_activities"):
        return None
    item = StudentActivity(
        student_id=student_id,
        activity_type=activity_type,
        title=title[:240],
        description=description,
        entity_type=entity_type,
        entity_id=entity_id,
    )
    db.add(item)
    if commit:
        db.commit()
        db.refresh(item)
    return item


def list_recent_activities(
    db: Session, student_id: UUID, limit: int = 12
) -> list[StudentActivity]:
    """Fetch recent activity entries strictly for the authenticated student."""
    if not table_exists(db, "student_activities"):
        return []
    stmt = (
        select(StudentActivity)
        .where(StudentActivity.student_id == student_id)
        .order_by(desc(StudentActivity.created_at))
        .limit(limit)
    )
    return list(db.scalars(stmt).all())


def compute_learning_streak(session_dates: list[date], today: date | None = None) -> int:
    """Compute consecutive days studied up to today or yesterday."""
    if not session_dates:
        return 0
    ref_today = today or datetime.now(timezone.utc).date()
    unique_dates = set(session_dates)
    if ref_today in unique_dates:
        cursor = ref_today
    elif (ref_today - timedelta(days=1)) in unique_dates:
        cursor = ref_today - timedelta(days=1)
    else:
        return 0

    streak = 0
    while cursor in unique_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak
