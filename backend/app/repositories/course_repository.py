from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.models.course import (
    Course,
    CourseEnrollment,
    CourseLesson,
    CourseLessonProgress,
    CourseModule,
    VideoWatchProgress,
)
from app.repositories.dashboard_repository import record_student_activity
from app.schemas.dashboard import ContinueLearningCourseItem


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def list_courses(
    db: Session,
    search: str | None = None,
    category: str | None = None,
    difficulty: str | None = None,
    include_unpublished: bool = False,
) -> list[Course]:
    stmt = select(Course)
    if not include_unpublished:
        stmt = stmt.where(Course.is_published.is_(True))
    if category and category.lower() != "all":
        stmt = stmt.where(Course.category == category)
    if difficulty and difficulty.lower() != "all":
        stmt = stmt.where(Course.difficulty == difficulty.lower())
    courses = list(db.scalars(stmt.order_by(Course.is_published.desc(), Course.title.asc())).all())
    if search and search.strip():
        needle = search.strip().lower()
        courses = [
            c
            for c in courses
            if needle in c.title.lower()
            or needle in c.description.lower()
            or needle in c.category.lower()
        ]
    return courses


def get_course_by_id(db: Session, course_id: UUID) -> Course | None:
    return db.scalar(select(Course).where(Course.id == course_id))


def list_modules_for_course(db: Session, course_id: UUID) -> list[CourseModule]:
    return list(
        db.scalars(
            select(CourseModule)
            .where(CourseModule.course_id == course_id)
            .order_by(CourseModule.order_index.asc())
        ).all()
    )


def list_lessons_for_course(
    db: Session, course_id: UUID, include_unpublished: bool = False
) -> list[CourseLesson]:
    stmt = select(CourseLesson).where(CourseLesson.course_id == course_id)
    if not include_unpublished:
        stmt = stmt.where(CourseLesson.is_published.is_(True))
    return list(db.scalars(stmt.order_by(CourseLesson.order_index.asc())).all())


def get_lesson_by_id(db: Session, lesson_id: UUID) -> CourseLesson | None:
    return db.scalar(select(CourseLesson).where(CourseLesson.id == lesson_id))


def get_enrollment(
    db: Session, student_id: UUID, course_id: UUID
) -> CourseEnrollment | None:
    return db.scalar(
        select(CourseEnrollment).where(
            CourseEnrollment.student_id == student_id,
            CourseEnrollment.course_id == course_id,
        )
    )


def list_enrollments_for_student(
    db: Session, student_id: UUID
) -> list[CourseEnrollment]:
    return list(
        db.scalars(
            select(CourseEnrollment)
            .where(CourseEnrollment.student_id == student_id)
            .order_by(desc(CourseEnrollment.enrolled_at))
        ).all()
    )


def create_enrollment(
    db: Session, student_id: UUID, course: Course
) -> CourseEnrollment:
    enrollment = CourseEnrollment(
        student_id=student_id,
        course_id=course.id,
        status="enrolled",
    )
    db.add(enrollment)
    db.flush()

    record_student_activity(
        db=db,
        student_id=student_id,
        activity_type="course_enrolled",
        title=f"Enrolled in {course.title}",
        description=f"Category: {course.category} ({course.difficulty})",
        entity_type="course",
        entity_id=course.id,
        commit=False,
    )
    db.commit()
    db.refresh(enrollment)
    return enrollment


def list_lesson_progress_for_course(
    db: Session, student_id: UUID, course_id: UUID
) -> dict[UUID, CourseLessonProgress]:
    rows = list(
        db.scalars(
            select(CourseLessonProgress).where(
                CourseLessonProgress.student_id == student_id,
                CourseLessonProgress.course_id == course_id,
            )
        ).all()
    )
    return {row.lesson_id: row for row in rows}


def get_lesson_progress(
    db: Session, student_id: UUID, lesson_id: UUID
) -> CourseLessonProgress | None:
    return db.scalar(
        select(CourseLessonProgress).where(
            CourseLessonProgress.student_id == student_id,
            CourseLessonProgress.lesson_id == lesson_id,
        )
    )


def get_video_progress(
    db: Session, student_id: UUID, lesson_id: UUID
) -> VideoWatchProgress | None:
    return db.scalar(
        select(VideoWatchProgress).where(
            VideoWatchProgress.student_id == student_id,
            VideoWatchProgress.lesson_id == lesson_id,
        )
    )


def list_video_progress_for_lessons(
    db: Session, student_id: UUID, lesson_ids: list[UUID]
) -> dict[UUID, VideoWatchProgress]:
    if not lesson_ids:
        return {}
    rows = list(
        db.scalars(
            select(VideoWatchProgress).where(
                VideoWatchProgress.student_id == student_id,
                VideoWatchProgress.lesson_id.in_(lesson_ids),
            )
        ).all()
    )
    return {row.lesson_id: row for row in rows}


def calculate_course_progress(
    db: Session, student_id: UUID, course_id: UUID
) -> tuple[int, int, float, list[UUID]]:
    required_lesson_ids = list(
        db.scalars(
            select(CourseLesson.id).where(
                CourseLesson.course_id == course_id,
                CourseLesson.is_published.is_(True),
                CourseLesson.is_required.is_(True),
            )
        ).all()
    )
    total_required = len(required_lesson_ids)
    if total_required == 0:
        return 0, 0, 0.0, []

    completed_ids = list(
        db.scalars(
            select(CourseLessonProgress.lesson_id).where(
                CourseLessonProgress.student_id == student_id,
                CourseLessonProgress.course_id == course_id,
                CourseLessonProgress.lesson_id.in_(required_lesson_ids),
                CourseLessonProgress.status == "completed",
            )
        ).all()
    )
    completed_count = len(completed_ids)
    pct = round((completed_count / total_required) * 100.0, 1)
    return completed_count, total_required, pct, completed_ids


def count_modules_and_lessons_bulk(
    db: Session, course_ids: list[UUID]
) -> dict[UUID, tuple[int, int]]:
    """Return (module_count, published_lesson_count) per course in two bulk queries."""
    if not course_ids:
        return {}
    mod_rows = db.execute(
        select(CourseModule.course_id, func.count(CourseModule.id))
        .where(CourseModule.course_id.in_(course_ids))
        .group_by(CourseModule.course_id)
    ).all()
    lesson_rows = db.execute(
        select(CourseLesson.course_id, func.count(CourseLesson.id))
        .where(
            CourseLesson.course_id.in_(course_ids),
            CourseLesson.is_published.is_(True),
        )
        .group_by(CourseLesson.course_id)
    ).all()
    mod_map = {cid: int(cnt) for cid, cnt in mod_rows}
    lesson_map = {cid: int(cnt) for cid, cnt in lesson_rows}
    return {cid: (mod_map.get(cid, 0), lesson_map.get(cid, 0)) for cid in course_ids}


def count_modules_and_lessons(
    db: Session, course_id: UUID
) -> tuple[int, int]:
    return count_modules_and_lessons_bulk(db, [course_id]).get(course_id, (0, 0))


def get_student_enrollment_summaries(
    db: Session, student_id: UUID
) -> list[ContinueLearningCourseItem]:
    """Return enrolled course progress summaries for Dashboard and My Learning."""
    enrollments = list_enrollments_for_student(db, student_id)
    results: list[ContinueLearningCourseItem] = []
    for enr in enrollments:
        course = get_course_by_id(db, enr.course_id)
        if course is None:
            continue
        completed, total, pct, _ = calculate_course_progress(db, student_id, course.id)
        last_lesson_title: str | None = None
        if enr.last_accessed_lesson_id is not None:
            lesson = get_lesson_by_id(db, enr.last_accessed_lesson_id)
            if lesson is not None:
                last_lesson_title = lesson.title
        results.append(
            ContinueLearningCourseItem(
                course_id=course.id,
                title=course.title,
                slug=course.slug,
                category=course.category,
                difficulty=course.difficulty,
                thumbnail_url=course.thumbnail_url,
                enrollment_status=enr.status,
                progress_percentage=pct,
                completed_lessons=completed,
                total_lessons=total,
                last_accessed_lesson_id=enr.last_accessed_lesson_id,
                last_accessed_lesson_title=last_lesson_title,
                enrolled_at=enr.enrolled_at,
            )
        )
    return results
