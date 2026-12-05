from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser
from app.models.course import CourseLessonProgress, VideoWatchProgress
from app.repositories import course_repository
from app.repositories.dashboard_repository import record_student_activity
from app.schemas.course import (
    CourseDetailResponse,
    CourseLessonResponse,
    CourseModuleWithLessonsResponse,
    CourseProgressResponse,
    CourseResourceItem,
    CourseSummaryResponse,
    EnrollmentResponse,
    LessonProgressResponse,
    VideoProgressUpdateRequest,
)
from app.services import profile_service
from app.services.course_seed import ensure_initial_courses_seeded


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _to_lesson_response(
    lesson,
    lp: CourseLessonProgress | None,
    vp: VideoWatchProgress | None,
) -> CourseLessonResponse:
    resources = [
        CourseResourceItem.model_validate(item) for item in (lesson.resources or [])
    ]
    return CourseLessonResponse(
        id=lesson.id,
        module_id=lesson.module_id,
        course_id=lesson.course_id,
        title=lesson.title,
        description=lesson.description,
        learning_objectives=[str(o) for o in (lesson.learning_objectives or [])],
        content=lesson.content,
        notes=lesson.notes,
        resources=resources,
        video_url=lesson.video_url,
        video_provider=lesson.video_provider,
        estimated_duration_minutes=lesson.estimated_duration_minutes,
        order_index=lesson.order_index,
        is_required=lesson.is_required,
        is_published=lesson.is_published,
        lesson_status=lp.status if lp else None,
        watched_percentage=float(vp.watched_percentage) if vp else 0.0,
        is_verified_playback=bool(vp.is_verified_playback) if vp else False,
    )


def list_catalog_courses(
    db: Session,
    current_user: AuthenticatedUser | None,
    search: str | None = None,
    category: str | None = None,
    difficulty: str | None = None,
    include_upcoming: bool = True,
) -> list[CourseSummaryResponse]:
    ensure_initial_courses_seeded(db)
    courses = course_repository.list_courses(
        db=db,
        search=search,
        category=category,
        difficulty=difficulty,
        include_unpublished=include_upcoming,
    )

    enrollments_by_course = {}
    if current_user is not None:
        for enr in course_repository.list_enrollments_for_student(db, current_user.user_id):
            enrollments_by_course[enr.course_id] = enr

    counts_by_course = course_repository.count_modules_and_lessons_bulk(
        db, [course.id for course in courses]
    )

    summaries: list[CourseSummaryResponse] = []
    for course in courses:
        mod_count, lesson_count = counts_by_course.get(course.id, (0, 0))
        enr = enrollments_by_course.get(course.id)
        pct = 0.0
        if enr is not None and current_user is not None:
            _, _, pct, _ = course_repository.calculate_course_progress(
                db, current_user.user_id, course.id
            )
        summaries.append(
            CourseSummaryResponse(
                id=course.id,
                title=course.title,
                slug=course.slug,
                description=course.description,
                category=course.category,
                difficulty=course.difficulty,
                instructor_name=course.instructor_name,
                thumbnail_url=course.thumbnail_url,
                estimated_duration=course.estimated_duration,
                is_free=course.is_free,
                is_published=course.is_published,
                module_count=mod_count,
                lesson_count=lesson_count,
                is_enrolled=enr is not None,
                enrollment_status=enr.status if enr else None,
                progress_percentage=pct,
            )
        )
    return summaries


def get_course_detail(
    db: Session, course_id: UUID, current_user: AuthenticatedUser | None
) -> CourseDetailResponse:
    ensure_initial_courses_seeded(db)
    course = course_repository.get_course_by_id(db, course_id)
    is_admin = current_user is not None and current_user.role == "admin"
    if course is None or (not course.is_published and not is_admin):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found.")

    modules = course_repository.list_modules_for_course(db, course.id)
    lessons = course_repository.list_lessons_for_course(
        db, course.id, include_unpublished=is_admin
    )

    lp_map = (
        course_repository.list_lesson_progress_for_course(
            db, current_user.user_id, course.id
        )
        if current_user
        else {}
    )
    vp_map = (
        course_repository.list_video_progress_for_lessons(
            db, current_user.user_id, [l.id for l in lessons]
        )
        if current_user
        else {}
    )
    enr = (
        course_repository.get_enrollment(db, current_user.user_id, course.id)
        if current_user
        else None
    )
    pct = 0.0
    if enr is not None and current_user is not None:
        _, _, pct, _ = course_repository.calculate_course_progress(
            db, current_user.user_id, course.id
        )

    lessons_by_mod: dict[UUID, list[CourseLessonResponse]] = {}
    for lesson in lessons:
        lessons_by_mod.setdefault(lesson.module_id, []).append(
            _to_lesson_response(lesson, lp_map.get(lesson.id), vp_map.get(lesson.id))
        )

    mod_responses = [
        CourseModuleWithLessonsResponse(
            id=mod.id,
            course_id=mod.course_id,
            title=mod.title,
            description=mod.description,
            order_index=mod.order_index,
            lessons=lessons_by_mod.get(mod.id, []),
        )
        for mod in modules
    ]

    return CourseDetailResponse(
        id=course.id,
        title=course.title,
        slug=course.slug,
        description=course.description,
        category=course.category,
        difficulty=course.difficulty,
        instructor_name=course.instructor_name,
        thumbnail_url=course.thumbnail_url,
        estimated_duration=course.estimated_duration,
        is_free=course.is_free,
        is_published=course.is_published,
        module_count=len(modules),
        lesson_count=len(lessons),
        is_enrolled=enr is not None,
        enrollment_status=enr.status if enr else None,
        progress_percentage=pct,
        learning_objectives=[str(x) for x in (course.learning_objectives or [])],
        syllabus=[str(x) for x in (course.syllabus or [])],
        certificate_min_lesson_pct=course.certificate_min_lesson_pct,
        certificate_min_quiz_pct=course.certificate_min_quiz_pct,
        modules=mod_responses,
    )


def get_course_modules(
    db: Session, course_id: UUID, current_user: AuthenticatedUser | None
) -> list[CourseModuleWithLessonsResponse]:
    detail = get_course_detail(db, course_id, current_user)
    return detail.modules


def get_course_lessons(
    db: Session, course_id: UUID, current_user: AuthenticatedUser | None
) -> list[CourseLessonResponse]:
    detail = get_course_detail(db, course_id, current_user)
    all_lessons: list[CourseLessonResponse] = []
    for mod in detail.modules:
        all_lessons.extend(mod.lessons)
    return all_lessons


def enroll_in_course(
    db: Session, current_user: AuthenticatedUser, course_id: UUID
) -> EnrollmentResponse:
    ensure_initial_courses_seeded(db)
    profile_service.get_or_create_student_profile(db, current_user)

    course = course_repository.get_course_by_id(db, course_id)
    if course is None or not course.is_published:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found or not yet published.",
        )
    if not course.is_free:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only free courses can be enrolled directly.",
        )

    existing = course_repository.get_enrollment(db, current_user.user_id, course.id)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already enrolled in this course.",
        )

    enr = course_repository.create_enrollment(db, current_user.user_id, course)
    completed, total, pct, _ = course_repository.calculate_course_progress(
        db, current_user.user_id, course.id
    )
    return EnrollmentResponse(
        id=enr.id,
        course_id=course.id,
        course_title=course.title,
        course_slug=course.slug,
        category=course.category,
        difficulty=course.difficulty,
        thumbnail_url=course.thumbnail_url,
        status=enr.status,
        progress_percentage=pct,
        completed_lessons=completed,
        total_lessons=total,
        last_accessed_lesson_id=enr.last_accessed_lesson_id,
        last_accessed_lesson_title=None,
        enrolled_at=enr.enrolled_at,
        completed_at=enr.completed_at,
    )


def get_my_enrollments(
    db: Session, current_user: AuthenticatedUser
) -> list[EnrollmentResponse]:
    enrollments = course_repository.list_enrollments_for_student(db, current_user.user_id)
    items: list[EnrollmentResponse] = []
    for enr in enrollments:
        course = course_repository.get_course_by_id(db, enr.course_id)
        if course is None:
            continue
        completed, total, pct, _ = course_repository.calculate_course_progress(
            db, current_user.user_id, course.id
        )
        last_title = None
        if enr.last_accessed_lesson_id:
            lesson = course_repository.get_lesson_by_id(db, enr.last_accessed_lesson_id)
            if lesson:
                last_title = lesson.title
        items.append(
            EnrollmentResponse(
                id=enr.id,
                course_id=course.id,
                course_title=course.title,
                course_slug=course.slug,
                category=course.category,
                difficulty=course.difficulty,
                thumbnail_url=course.thumbnail_url,
                status=enr.status,
                progress_percentage=pct,
                completed_lessons=completed,
                total_lessons=total,
                last_accessed_lesson_id=enr.last_accessed_lesson_id,
                last_accessed_lesson_title=last_title,
                enrolled_at=enr.enrolled_at,
                completed_at=enr.completed_at,
            )
        )
    return items


def get_course_progress(
    db: Session, current_user: AuthenticatedUser, course_id: UUID
) -> CourseProgressResponse:
    enr = course_repository.get_enrollment(db, current_user.user_id, course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must enroll in this course before accessing progress.",
        )
    completed, total, pct, completed_ids = course_repository.calculate_course_progress(
        db, current_user.user_id, course_id
    )
    return CourseProgressResponse(
        course_id=course_id,
        enrollment_status=enr.status,
        completed_required_lessons=completed,
        total_required_lessons=total,
        progress_percentage=pct,
        completed_lesson_ids=completed_ids,
        last_accessed_lesson_id=enr.last_accessed_lesson_id,
    )


def mark_lesson_started(
    db: Session, current_user: AuthenticatedUser, lesson_id: UUID
) -> LessonProgressResponse:
    lesson = course_repository.get_lesson_by_id(db, lesson_id)
    if lesson is None or not lesson.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")

    enr = course_repository.get_enrollment(db, current_user.user_id, lesson.course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enroll in the course to track lesson progress.",
        )

    lp = course_repository.get_lesson_progress(db, current_user.user_id, lesson.id)
    if lp is None:
        lp = CourseLessonProgress(
            student_id=current_user.user_id,
            course_id=lesson.course_id,
            lesson_id=lesson.id,
            status="started",
        )
        db.add(lp)

    enr.last_accessed_lesson_id = lesson.id
    if enr.status == "enrolled":
        enr.status = "in_progress"
    db.add(enr)
    db.commit()
    db.refresh(lp)

    return _build_lesson_progress_response(db, current_user.user_id, lesson.course_id, lesson.id, lp)


def complete_lesson(
    db: Session, current_user: AuthenticatedUser, lesson_id: UUID
) -> LessonProgressResponse:
    lesson = course_repository.get_lesson_by_id(db, lesson_id)
    if lesson is None or not lesson.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")

    enr = course_repository.get_enrollment(db, current_user.user_id, lesson.course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must enroll in this course before completing lessons.",
        )

    # If the lesson has verifiable HTML5 video playback, verify >= 80% watched
    if lesson.video_provider == "html5" and lesson.video_url:
        vp = course_repository.get_video_progress(db, current_user.user_id, lesson.id)
        if vp is None or not vp.is_verified_playback or vp.watched_percentage < 80.0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Watch at least 80% of the lesson video before marking it completed.",
            )

    lp = course_repository.get_lesson_progress(db, current_user.user_id, lesson.id)
    newly_completed = False
    if lp is None:
        lp = CourseLessonProgress(
            student_id=current_user.user_id,
            course_id=lesson.course_id,
            lesson_id=lesson.id,
            status="completed",
            completed_at=_utcnow(),
        )
        newly_completed = True
    elif lp.status != "completed":
        lp.status = "completed"
        lp.completed_at = _utcnow()
        newly_completed = True
    db.add(lp)

    enr.last_accessed_lesson_id = lesson.id
    db.flush()

    completed, total, pct, _ = course_repository.calculate_course_progress(
        db, current_user.user_id, lesson.course_id
    )
    if total > 0 and completed == total:
        enr.status = "completed"
        enr.completed_at = _utcnow()
    else:
        enr.status = "in_progress"
    db.add(enr)

    if newly_completed:
        record_student_activity(
            db=db,
            student_id=current_user.user_id,
            activity_type="lesson_completed",
            title=f"Completed lesson: {lesson.title}",
            description=f"Course progress: {pct}%",
            entity_type="course_lesson",
            entity_id=lesson.id,
            commit=False,
        )

    db.commit()
    db.refresh(lp)
    return _build_lesson_progress_response(db, current_user.user_id, lesson.course_id, lesson.id, lp)


def get_lesson_progress_detail(
    db: Session, current_user: AuthenticatedUser, lesson_id: UUID
) -> LessonProgressResponse:
    lesson = course_repository.get_lesson_by_id(db, lesson_id)
    if lesson is None or not lesson.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")
    enr = course_repository.get_enrollment(db, current_user.user_id, lesson.course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must enroll in this course before viewing lesson progress.",
        )
    lp = course_repository.get_lesson_progress(db, current_user.user_id, lesson.id)
    return _build_lesson_progress_response(db, current_user.user_id, lesson.course_id, lesson.id, lp)


def update_video_progress(
    db: Session,
    current_user: AuthenticatedUser,
    lesson_id: UUID,
    payload: VideoProgressUpdateRequest,
) -> LessonProgressResponse:
    lesson = course_repository.get_lesson_by_id(db, lesson_id)
    if lesson is None or not lesson.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")
    enr = course_repository.get_enrollment(db, current_user.user_id, lesson.course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enroll in the course to save video progress.",
        )

    watched = min(payload.watched_duration_seconds, payload.total_duration_seconds)
    pct = round((watched / payload.total_duration_seconds) * 100.0, 2)
    is_verified = payload.provider == "html5" and lesson.video_provider == "html5"

    vp = course_repository.get_video_progress(db, current_user.user_id, lesson.id)
    if vp is None:
        vp = VideoWatchProgress(
            student_id=current_user.user_id,
            lesson_id=lesson.id,
            started=True,
            watched_duration_seconds=watched,
            total_duration_seconds=payload.total_duration_seconds,
            watched_percentage=pct,
            is_verified_playback=is_verified,
            completed=is_verified and pct >= 80.0,
        )
    else:
        vp.started = True
        vp.watched_duration_seconds = max(vp.watched_duration_seconds, watched)
        vp.total_duration_seconds = payload.total_duration_seconds
        vp.watched_percentage = round(
            (vp.watched_duration_seconds / vp.total_duration_seconds) * 100.0, 2
        )
        vp.is_verified_playback = is_verified
        vp.completed = is_verified and vp.watched_percentage >= 80.0
    db.add(vp)
    db.commit()

    lp = course_repository.get_lesson_progress(db, current_user.user_id, lesson.id)
    return _build_lesson_progress_response(db, current_user.user_id, lesson.course_id, lesson.id, lp)


def _build_lesson_progress_response(
    db: Session,
    student_id: UUID,
    course_id: UUID,
    lesson_id: UUID,
    lp: CourseLessonProgress | None,
) -> LessonProgressResponse:
    vp = course_repository.get_video_progress(db, student_id, lesson_id)
    _, _, course_pct, _ = course_repository.calculate_course_progress(db, student_id, course_id)
    return LessonProgressResponse(
        lesson_id=lesson_id,
        course_id=course_id,
        status=lp.status if lp else "not_started",
        started_at=lp.started_at if lp else None,
        completed_at=lp.completed_at if lp else None,
        video_started=bool(vp.started) if vp else False,
        watched_duration_seconds=vp.watched_duration_seconds if vp else 0,
        total_duration_seconds=vp.total_duration_seconds if vp else 0,
        watched_percentage=float(vp.watched_percentage) if vp else 0.0,
        is_verified_playback=bool(vp.is_verified_playback) if vp else False,
        course_progress_percentage=course_pct,
    )
