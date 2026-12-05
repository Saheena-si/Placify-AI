from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser
from app.models.assessment import AssignmentSubmission, QuizAttempt
from app.repositories import assessment_repository, course_repository, dashboard_repository
from app.schemas.assessment import (
    AssessmentsOverviewResponse,
    AssignmentResponse,
    AssignmentSubmissionResponse,
    CourseAssessmentsResponse,
    QuizAttemptSummaryResponse,
    QuizQuestionPublicResponse,
    QuizQuestionResultResponse,
    QuizResponse,
    StartQuizResponse,
    SubmitAssignmentRequest,
    SubmitQuizRequest,
    SubmitQuizResponse,
)
from app.services.assessment_seed import ensure_assessments_seeded


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _to_submission_resp(sub: AssignmentSubmission) -> AssignmentSubmissionResponse:
    return AssignmentSubmissionResponse(
        id=sub.id,
        assignment_id=sub.assignment_id,
        course_id=sub.course_id,
        submission_text=sub.submission_text,
        code_submission=sub.code_submission,
        github_url=sub.github_url,
        status=sub.status,
        score=sub.score,
        feedback=sub.feedback,
        submitted_at=sub.submitted_at,
        reviewed_at=sub.reviewed_at,
    )


def _to_attempt_resp(attempt: QuizAttempt) -> QuizAttemptSummaryResponse:
    return QuizAttemptSummaryResponse(
        id=attempt.id,
        quiz_id=attempt.quiz_id,
        status=attempt.status,
        score_percentage=float(attempt.score_percentage),
        correct_count=attempt.correct_count,
        total_questions=attempt.total_questions,
        passed=attempt.passed,
        started_at=attempt.started_at,
        submitted_at=attempt.submitted_at,
    )


def _build_course_assignments(
    db: Session,
    student_id: UUID,
    course_id: UUID,
    course_title: str,
    enrolled_at: datetime | None,
) -> list[AssignmentResponse]:
    assignments = assessment_repository.list_assignments_for_course(db, course_id)
    results: list[AssignmentResponse] = []
    for item in assignments:
        subs = assessment_repository.list_submissions_for_student(
            db, student_id, assignment_id=item.id
        )
        sub_resps = [_to_submission_resp(s) for s in subs]
        due_date = (
            enrolled_at + timedelta(days=item.due_days_after_enroll)
            if enrolled_at is not None and item.due_days_after_enroll is not None
            else None
        )
        results.append(
            AssignmentResponse(
                id=item.id,
                course_id=course_id,
                course_title=course_title,
                title=item.title,
                description=item.description,
                instructions=item.instructions,
                difficulty=item.difficulty,
                evaluation_criteria=[str(c) for c in (item.evaluation_criteria or [])],
                is_mandatory=item.is_mandatory,
                due_date=due_date,
                latest_submission=sub_resps[0] if sub_resps else None,
                submission_history=sub_resps,
            )
        )
    return results


def _build_course_quizzes(
    db: Session,
    student_id: UUID,
    course_id: UUID,
    course_title: str,
) -> list[QuizResponse]:
    quizzes = assessment_repository.list_quizzes_for_course(db, course_id)
    results: list[QuizResponse] = []
    for quiz in quizzes:
        questions = assessment_repository.list_questions_for_quiz(db, quiz.id)
        attempts = assessment_repository.list_attempts_for_student(
            db, student_id, quiz_id=quiz.id
        )
        submitted = [a for a in attempts if a.status == "submitted"]
        best_score = max((float(a.score_percentage) for a in submitted), default=None)
        passed = any(a.passed for a in submitted)
        results.append(
            QuizResponse(
                id=quiz.id,
                course_id=course_id,
                course_title=course_title,
                title=quiz.title,
                topic=quiz.topic,
                description=quiz.description,
                passing_percentage=quiz.passing_percentage,
                time_limit_minutes=quiz.time_limit_minutes,
                is_final_assessment=quiz.is_final_assessment,
                questions=[
                    QuizQuestionPublicResponse(
                        id=q.id,
                        question_text=q.question_text,
                        question_type="multiple_select"
                        if q.question_type == "multiple_select"
                        else "single_choice",
                        options=[str(o) for o in (q.options or [])],
                        code_snippet=q.code_snippet,
                        order_index=q.order_index,
                    )
                    for q in questions
                ],
                attempts=[_to_attempt_resp(a) for a in attempts],
                best_score=best_score,
                passed=passed,
            )
        )
    return results


def get_course_assessments(
    db: Session, current_user: AuthenticatedUser, course_id: UUID
) -> CourseAssessmentsResponse:
    ensure_assessments_seeded(db)
    course = course_repository.get_course_by_id(db, course_id)
    if course is None or (not course.is_published and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found.")

    enr = course_repository.get_enrollment(db, current_user.user_id, course.id)
    if enr is None and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enroll in the course to access its assignments and quizzes.",
        )

    assignments = _build_course_assignments(
        db,
        current_user.user_id,
        course.id,
        course.title,
        enr.enrolled_at if enr else None,
    )
    quizzes = _build_course_quizzes(db, current_user.user_id, course.id, course.title)
    return CourseAssessmentsResponse(
        course_id=course.id,
        course_title=course.title,
        assignments=assignments,
        quizzes=quizzes,
    )


def get_assessments_overview(
    db: Session, current_user: AuthenticatedUser
) -> AssessmentsOverviewResponse:
    ensure_assessments_seeded(db)
    enrollments = course_repository.list_enrollments_for_student(db, current_user.user_id)
    all_assignments: list[AssignmentResponse] = []
    all_quizzes: list[QuizResponse] = []
    areas_to_improve: list[str] = []

    for enr in enrollments:
        course = course_repository.get_course_by_id(db, enr.course_id)
        if course is None:
            continue
        all_assignments.extend(
            _build_course_assignments(
                db, current_user.user_id, course.id, course.title, enr.enrolled_at
            )
        )
        quizzes = _build_course_quizzes(db, current_user.user_id, course.id, course.title)
        all_quizzes.extend(quizzes)
        for qz in quizzes:
            if qz.attempts and not qz.passed:
                areas_to_improve.append(f"Review {qz.topic} ({qz.title})")

    return AssessmentsOverviewResponse(
        available_assignments=all_assignments,
        quizzes=all_quizzes,
        areas_to_improve=areas_to_improve,
    )


def submit_assignment(
    db: Session,
    current_user: AuthenticatedUser,
    assignment_id: UUID,
    payload: SubmitAssignmentRequest,
) -> AssignmentSubmissionResponse:
    ensure_assessments_seeded(db)
    assignment = assessment_repository.get_assignment_by_id(db, assignment_id)
    if assignment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found.")

    enr = course_repository.get_enrollment(db, current_user.user_id, assignment.course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must enroll in the course before submitting assignments.",
        )

    sub = AssignmentSubmission(
        assignment_id=assignment.id,
        course_id=assignment.course_id,
        student_id=current_user.user_id,
        submission_text=payload.submission_text.strip() if payload.submission_text else None,
        code_submission=payload.code_submission.strip() if payload.code_submission else None,
        github_url=payload.github_url.strip() if payload.github_url else None,
        status="submitted",
    )
    db.add(sub)
    db.flush()

    dashboard_repository.record_student_activity(
        db=db,
        student_id=current_user.user_id,
        activity_type="study_session",
        title=f"Submitted assignment: {assignment.title}",
        description="Status: submitted (pending review)",
        entity_type="assignment_submission",
        entity_id=sub.id,
        commit=False,
    )

    db.commit()
    db.refresh(sub)
    return _to_submission_resp(sub)


def start_quiz_attempt(
    db: Session, current_user: AuthenticatedUser, quiz_id: UUID
) -> StartQuizResponse:
    ensure_assessments_seeded(db)
    quiz = assessment_repository.get_quiz_by_id(db, quiz_id)
    if quiz is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    enr = course_repository.get_enrollment(db, current_user.user_id, quiz.course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must enroll in the course before starting a quiz.",
        )

    questions = assessment_repository.list_questions_for_quiz(db, quiz.id)
    attempt = QuizAttempt(
        quiz_id=quiz.id,
        course_id=quiz.course_id,
        student_id=current_user.user_id,
        status="in_progress",
        total_questions=len(questions),
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return StartQuizResponse(
        attempt_id=attempt.id,
        quiz_id=quiz.id,
        started_at=attempt.started_at,
        time_limit_minutes=quiz.time_limit_minutes,
    )


def submit_quiz_attempt(
    db: Session,
    current_user: AuthenticatedUser,
    quiz_id: UUID,
    payload: SubmitQuizRequest,
) -> SubmitQuizResponse:
    ensure_assessments_seeded(db)
    quiz = assessment_repository.get_quiz_by_id(db, quiz_id)
    if quiz is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    enr = course_repository.get_enrollment(db, current_user.user_id, quiz.course_id)
    if enr is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must enroll in the course before submitting a quiz.",
        )

    questions = assessment_repository.list_questions_for_quiz(db, quiz.id)
    if not questions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quiz has no questions configured.",
        )

    if payload.attempt_id is not None:
        attempt = assessment_repository.get_attempt_by_id(
            db, payload.attempt_id, current_user.user_id
        )
        if attempt is None or attempt.quiz_id != quiz.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attempt not found.")
        if attempt.status == "submitted":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This quiz attempt has already been submitted.",
            )
    else:
        attempt = QuizAttempt(
            quiz_id=quiz.id,
            course_id=quiz.course_id,
            student_id=current_user.user_id,
            status="in_progress",
            total_questions=len(questions),
        )
        db.add(attempt)
        db.flush()

    now = _utcnow()
    # Enforce timed quiz constraint with 60s network grace
    if quiz.time_limit_minutes is not None:
        started_utc = (
            attempt.started_at.replace(tzinfo=timezone.utc)
            if attempt.started_at.tzinfo is None
            else attempt.started_at
        )
        elapsed_seconds = (now - started_utc).total_seconds()
        if elapsed_seconds > (quiz.time_limit_minutes * 60) + 60:
            attempt.status = "expired"
            attempt.submitted_at = now
            db.add(attempt)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Quiz time limit expired. Please start a new attempt.",
            )

    correct_count = 0
    question_results: list[QuizQuestionResultResponse] = []
    areas_to_improve: list[str] = []

    for q in questions:
        raw_selected = payload.answers.get(str(q.id), [])
        selected_set = sorted({int(idx) for idx in raw_selected})
        correct_set = sorted({int(idx) for idx in (q.correct_options or [])})
        is_correct = selected_set == correct_set
        if is_correct:
            correct_count += 1
        else:
            areas_to_improve.append(q.question_text[:100])

        question_results.append(
            QuizQuestionResultResponse(
                id=q.id,
                question_text=q.question_text,
                question_type="multiple_select"
                if q.question_type == "multiple_select"
                else "single_choice",
                options=[str(o) for o in (q.options or [])],
                code_snippet=q.code_snippet,
                order_index=q.order_index,
                selected_options=selected_set,
                correct_options=correct_set,
                is_correct=is_correct,
                explanation=q.explanation,
            )
        )

    total = len(questions)
    score_pct = round((correct_count / total) * 100.0, 2)
    passed = score_pct >= float(quiz.passing_percentage)

    attempt.answers = payload.answers
    attempt.correct_count = correct_count
    attempt.total_questions = total
    attempt.score_percentage = score_pct
    attempt.passed = passed
    attempt.status = "submitted"
    attempt.submitted_at = now
    db.add(attempt)

    dashboard_repository.record_student_activity(
        db=db,
        student_id=current_user.user_id,
        activity_type="study_session",
        title=f"Completed quiz: {quiz.title} ({score_pct}%)",
        description="Passed" if passed else f"Passing score required: {quiz.passing_percentage}%",
        entity_type="quiz_attempt",
        entity_id=attempt.id,
        commit=False,
    )

    db.commit()
    db.refresh(attempt)

    return SubmitQuizResponse(
        attempt=_to_attempt_resp(attempt),
        question_results=question_results,
        areas_to_improve=areas_to_improve,
    )
