from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.assessment import (
    AssignmentSubmission,
    CourseAssignment,
    CourseQuiz,
    QuizAttempt,
    QuizQuestion,
)


def list_assignments_for_course(db: Session, course_id: UUID) -> list[CourseAssignment]:
    return list(
        db.scalars(
            select(CourseAssignment)
            .where(CourseAssignment.course_id == course_id)
            .order_by(CourseAssignment.order_index.asc())
        ).all()
    )


def get_assignment_by_id(db: Session, assignment_id: UUID) -> CourseAssignment | None:
    return db.scalar(select(CourseAssignment).where(CourseAssignment.id == assignment_id))


def list_submissions_for_student(
    db: Session, student_id: UUID, assignment_id: UUID | None = None
) -> list[AssignmentSubmission]:
    stmt = select(AssignmentSubmission).where(AssignmentSubmission.student_id == student_id)
    if assignment_id is not None:
        stmt = stmt.where(AssignmentSubmission.assignment_id == assignment_id)
    return list(db.scalars(stmt.order_by(desc(AssignmentSubmission.submitted_at))).all())


def list_quizzes_for_course(db: Session, course_id: UUID) -> list[CourseQuiz]:
    return list(
        db.scalars(
            select(CourseQuiz)
            .where(CourseQuiz.course_id == course_id)
            .order_by(CourseQuiz.order_index.asc())
        ).all()
    )


def get_quiz_by_id(db: Session, quiz_id: UUID) -> CourseQuiz | None:
    return db.scalar(select(CourseQuiz).where(CourseQuiz.id == quiz_id))


def list_questions_for_quiz(db: Session, quiz_id: UUID) -> list[QuizQuestion]:
    return list(
        db.scalars(
            select(QuizQuestion)
            .where(QuizQuestion.quiz_id == quiz_id)
            .order_by(QuizQuestion.order_index.asc())
        ).all()
    )


def list_attempts_for_student(
    db: Session, student_id: UUID, quiz_id: UUID | None = None
) -> list[QuizAttempt]:
    stmt = select(QuizAttempt).where(QuizAttempt.student_id == student_id)
    if quiz_id is not None:
        stmt = stmt.where(QuizAttempt.quiz_id == quiz_id)
    return list(db.scalars(stmt.order_by(desc(QuizAttempt.started_at))).all())


def get_attempt_by_id(
    db: Session, attempt_id: UUID, student_id: UUID
) -> QuizAttempt | None:
    return db.scalar(
        select(QuizAttempt).where(
            QuizAttempt.id == attempt_id,
            QuizAttempt.student_id == student_id,
        )
    )
