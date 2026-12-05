from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser
from app.repositories import dashboard_repository
from app.schemas.dashboard import (
    ActiveRoadmapSummary,
    DailyActivityPoint,
    DashboardActivityResponse,
    DashboardOverviewResponse,
    LearningProgressResponse,
    LogStudySessionRequest,
    RecentActivitiesResponse,
    RecentActivityItem,
    RecommendationsResponse,
    StudySessionResponse,
)
from app.services import profile_service


def get_dashboard_overview(
    db: Session, current_user: AuthenticatedUser
) -> DashboardOverviewResponse:
    """Build personalized dashboard overview strictly from real database records."""
    profile = profile_service.get_or_create_student_profile(db, current_user)
    sessions = dashboard_repository.list_study_sessions(db, current_user.user_id)

    total_minutes = sum(s.duration_minutes for s in sessions)
    total_hours = round(total_minutes / 60.0, 1)
    streak = dashboard_repository.compute_learning_streak([s.session_date for s in sessions])

    active_roadmap: ActiveRoadmapSummary | None = None
    courses_enrolled = 0
    courses_completed = 0
    certificates_earned: int | None = None

    # Phase 5 roadmap integration (when tables exist)
    if dashboard_repository.table_exists(db, "learning_roadmaps"):
        from app.repositories import ai_repository  # deferred to avoid circular imports

        active_roadmap = ai_repository.get_active_roadmap_summary(db, current_user.user_id)

    # Phase 6 course enrollment integration (when tables exist)
    if dashboard_repository.table_exists(db, "course_enrollments"):
        from app.repositories import course_repository  # deferred to avoid circular imports

        enrolled_items = course_repository.get_student_enrollment_summaries(
            db, current_user.user_id
        )
        courses_enrolled = len(enrolled_items)
        courses_completed = sum(1 for item in enrolled_items if item.progress_percentage >= 100.0)

    # Phase 8 certificates count (when table exists)
    if dashboard_repository.table_exists(db, "certificates"):
        from app.repositories import certificate_repository

        certificates_earned = certificate_repository.count_active_certificates_for_student(
            db, current_user.user_id
        )

    dsa_problems_solved: int | None = None
    if dashboard_repository.table_exists(db, "dsa_user_progress"):
        from app.models.dsa_placement import DSAUserProgress
        from sqlalchemy import select

        has_dsa_activity = db.scalar(
            select(DSAUserProgress.id)
            .where(DSAUserProgress.student_id == current_user.user_id)
            .limit(1)
        )

        if has_dsa_activity is not None:
            from app.services import dsa_placement_service

            dsa_stats = dsa_placement_service.get_dsa_stats(
                db, current_user.user_id
            )
            dsa_problems_solved = dsa_stats.solved_count
    # Compute overall preparation progress from available active indicators only
    progress_signals: list[float] = []
    if active_roadmap is not None:
        progress_signals.append(active_roadmap.progress_percentage)
    if courses_enrolled > 0 and dashboard_repository.table_exists(db, "course_enrollments"):
        from app.repositories import course_repository

        enrolled_items = course_repository.get_student_enrollment_summaries(
            db, current_user.user_id
        )
        avg_course = sum(i.progress_percentage for i in enrolled_items) / len(enrolled_items)
        progress_signals.append(avg_course)

    overall_progress = (
        round(sum(progress_signals) / len(progress_signals), 1) if progress_signals else 0.0
    )

    return DashboardOverviewResponse(
        student_name=profile.full_name,
        student_code=profile.student_code,
        college=profile.college,
        department=profile.department,
        graduation_year=profile.graduation_year,
        overall_preparation_progress=overall_progress,
        total_learning_hours=total_hours,
        daily_learning_streak=streak,
        dsa_problems_solved=dsa_problems_solved,
        courses_enrolled=courses_enrolled,
        courses_completed=courses_completed,
        certificates_earned=certificates_earned,
        projects_completed=None,  # Phase 10/12
        active_roadmap=active_roadmap,
        placement_summary={
            "learning_progress_pct": overall_progress,
            "active_roadmap_goal": active_roadmap.learning_goal if active_roadmap else None,
            "dsa_status": (
                f"{dsa_problems_solved} solved" if dsa_problems_solved is not None else "Coming in Phase 9"
            ),
            "projects_status": "Coming in Phase 12",
            "skills_status": "Tracked in Placement Tracker",
        },
    )


def get_dashboard_activity(
    db: Session, current_user: AuthenticatedUser
) -> DashboardActivityResponse:
    """Return 7-day rolling study activity computed from study_sessions."""
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=6)
    sessions = dashboard_repository.list_study_sessions_since(
        db, current_user.user_id, start_date=start_date
    )

    minutes_by_date: dict = defaultdict(int)
    count_by_date: dict = defaultdict(int)
    for item in sessions:
        minutes_by_date[item.session_date] += item.duration_minutes
        count_by_date[item.session_date] += 1

    daily_points: list[DailyActivityPoint] = []
    for offset in range(7):
        day = start_date + timedelta(days=offset)
        mins = minutes_by_date.get(day, 0)
        daily_points.append(
            DailyActivityPoint(
                date=day,
                day_label=day.strftime("%a"),
                hours=round(mins / 60.0, 2),
                sessions_count=count_by_date.get(day, 0),
            )
        )

    total_minutes = sum(minutes_by_date.values())
    total_sessions = sum(count_by_date.values())
    active_days = sum(1 for p in daily_points if p.sessions_count > 0)

    return DashboardActivityResponse(
        weekly_hours=round(total_minutes / 60.0, 1),
        total_sessions=total_sessions,
        active_days=active_days,
        has_activity=total_sessions > 0,
        daily=daily_points,
    )


def get_recent_activities(
    db: Session, current_user: AuthenticatedUser, limit: int = 12
) -> RecentActivitiesResponse:
    """Return recent student activities owned by the authenticated student."""
    rows = dashboard_repository.list_recent_activities(db, current_user.user_id, limit=limit)
    return RecentActivitiesResponse(
        items=[
            RecentActivityItem(
                id=row.id,
                activity_type=row.activity_type,
                title=row.title,
                description=row.description,
                entity_type=row.entity_type,
                entity_id=row.entity_id,
                created_at=row.created_at,
            )
            for row in rows
        ]
    )


def get_learning_progress(
    db: Session, current_user: AuthenticatedUser
) -> LearningProgressResponse:
    """Return Continue Learning and Enrolled Courses records when Phase 6 schema exists."""
    courses_available = dashboard_repository.table_exists(db, "course_enrollments")
    if not courses_available:
        return LearningProgressResponse(
            continue_learning=[],
            enrolled_courses=[],
            courses_module_available=False,
        )

    from app.repositories import course_repository

    enrolled = course_repository.get_student_enrollment_summaries(db, current_user.user_id)
    in_progress = [item for item in enrolled if item.progress_percentage < 100.0]
    return LearningProgressResponse(
        continue_learning=in_progress[:4],
        enrolled_courses=enrolled,
        courses_module_available=True,
    )


def get_recommendations(
    db: Session, current_user: AuthenticatedUser
) -> RecommendationsResponse:
    """Return persisted AI/learning recommendations when Phase 5 schema exists."""
    ai_available = dashboard_repository.table_exists(db, "learning_recommendations")
    if not ai_available:
        return RecommendationsResponse(items=[], ai_module_available=False)

    from app.repositories import ai_repository

    items = ai_repository.list_active_recommendations(db, current_user.user_id)
    return RecommendationsResponse(items=items, ai_module_available=True)


def log_study_session(
    db: Session, current_user: AuthenticatedUser, payload: LogStudySessionRequest
) -> StudySessionResponse:
    """Create a validated study session for the authenticated student."""
    # Ensure profile exists before referencing profiles.id foreign key
    profile_service.get_or_create_student_profile(db, current_user)
    created = dashboard_repository.create_study_session(
        db=db,
        student_id=current_user.user_id,
        topic=payload.topic,
        source_type=payload.source_type,
        duration_minutes=payload.duration_minutes,
        session_date=payload.session_date,
        notes=payload.notes,
    )
    return StudySessionResponse(
        id=created.id,
        topic=created.topic,
        source_type=created.source_type,
        duration_minutes=created.duration_minutes,
        session_date=created.session_date,
        notes=created.notes,
        created_at=created.created_at,
    )
