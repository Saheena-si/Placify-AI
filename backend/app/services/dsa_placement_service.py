from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser
from app.models.dsa_placement import (
    DSAProblem,
    DSAUserProgress,
    JobApplication,
    PlacementChecklistItem,
    PlacementGoal,
    StudentSkill,
)
from app.repositories.dashboard_repository import record_student_activity
from app.schemas.dsa_placement import (
    ChecklistItemCreateRequest,
    ChecklistItemResponse,
    DSAExample,
    DSAProblemResponse,
    DSAStatsResponse,
    JobApplicationCreateRequest,
    JobApplicationResponse,
    JobApplicationUpdateRequest,
    PlacementGoalResponse,
    PlacementGoalUpdateRequest,
    PlacementOverviewResponse,
    StudentSkillCreateRequest,
    StudentSkillResponse,
    UpdateDSAProgressRequest,
)
from app.services import profile_service
from app.services.dsa_seed import ensure_dsa_problems_seeded


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def list_dsa_problems(
    db: Session,
    current_user: AuthenticatedUser,
    topic: str | None = None,
    difficulty: str | None = None,
    bookmarked_only: bool = False,
    revision_only: bool = False,
) -> list[DSAProblemResponse]:
    ensure_dsa_problems_seeded(db)
    stmt = select(DSAProblem)
    if topic and topic.lower() != "all":
        stmt = stmt.where(DSAProblem.topic == topic)
    if difficulty and difficulty.lower() != "all":
        stmt = stmt.where(DSAProblem.difficulty == difficulty)
    problems = list(db.scalars(stmt.order_by(DSAProblem.topic.asc(), DSAProblem.title.asc())).all())

    prog_rows = list(
        db.scalars(
            select(DSAUserProgress).where(DSAUserProgress.student_id == current_user.user_id)
        ).all()
    )
    prog_map = {p.problem_id: p for p in prog_rows}

    results: list[DSAProblemResponse] = []
    for prob in problems:
        prog = prog_map.get(prob.id)
        if bookmarked_only and not (prog and prog.is_bookmarked):
            continue
        if revision_only and not (prog and prog.in_revision_list):
            continue
        results.append(
            DSAProblemResponse(
                id=prob.id,
                title=prob.title,
                slug=prob.slug,
                topic=prob.topic,
                difficulty=prob.difficulty,  # type: ignore[arg-type]
                statement=prob.statement,
                examples=[DSAExample.model_validate(e) for e in (prob.examples or [])],
                constraints=[str(c) for c in (prob.constraints or [])],
                hints=[str(h) for h in (prob.hints or [])],
                editorial=prob.editorial,
                python_solution=prob.python_solution,
                java_solution=prob.java_solution,
                external_practice_url=prob.external_practice_url,
                status=prog.status if prog else "unsolved",  # type: ignore[arg-type]
                is_bookmarked=bool(prog.is_bookmarked) if prog else False,
                in_revision_list=bool(prog.in_revision_list) if prog else False,
                notes=prog.notes if prog else None,
                last_language=prog.last_language if prog else "Python",
                last_code_draft=prog.last_code_draft if prog else None,
                solved_at=prog.solved_at if prog else None,
            )
        )
    return results


def get_dsa_stats(db: Session, student_id: UUID) -> DSAStatsResponse:
    ensure_dsa_problems_seeded(db)
    problems = list(db.scalars(select(DSAProblem)).all())
    prog_rows = list(
        db.scalars(select(DSAUserProgress).where(DSAUserProgress.student_id == student_id)).all()
    )
    prog_map = {p.problem_id: p for p in prog_rows}

    topic_breakdown: dict[str, dict[str, int]] = {}
    solved = attempted = easy = medium = hard = bookmarked = revision = 0
    for prob in problems:
        bucket = topic_breakdown.setdefault(prob.topic, {"total": 0, "solved": 0})
        bucket["total"] += 1
        prog = prog_map.get(prob.id)
        if prog:
            if prog.is_bookmarked:
                bookmarked += 1
            if prog.in_revision_list:
                revision += 1
            if prog.status == "solved":
                solved += 1
                bucket["solved"] += 1
                if prob.difficulty == "Easy":
                    easy += 1
                elif prob.difficulty == "Medium":
                    medium += 1
                else:
                    hard += 1
            elif prog.status == "attempted":
                attempted += 1

    return DSAStatsResponse(
        total_problems=len(problems),
        solved_count=solved,
        attempted_count=attempted,
        easy_solved=easy,
        medium_solved=medium,
        hard_solved=hard,
        bookmarked_count=bookmarked,
        revision_count=revision,
        topic_breakdown=topic_breakdown,
    )


def update_dsa_progress(
    db: Session,
    current_user: AuthenticatedUser,
    problem_id: UUID,
    payload: UpdateDSAProgressRequest,
) -> DSAProblemResponse:
    ensure_dsa_problems_seeded(db)
    profile_service.get_or_create_student_profile(db, current_user)
    prob = db.scalar(select(DSAProblem).where(DSAProblem.id == problem_id))
    if prob is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="DSA problem not found.")

    prog = db.scalar(
        select(DSAUserProgress).where(
            DSAUserProgress.student_id == current_user.user_id,
            DSAUserProgress.problem_id == prob.id,
        )
    )
    was_solved = bool(prog and prog.status == "solved")
    if prog is None:
        prog = DSAUserProgress(student_id=current_user.user_id, problem_id=prob.id)
        db.add(prog)

    if payload.status is not None:
        prog.status = payload.status
        if payload.status == "solved" and prog.solved_at is None:
            prog.solved_at = _utcnow()
        elif payload.status != "solved":
            prog.solved_at = None
    if payload.is_bookmarked is not None:
        prog.is_bookmarked = payload.is_bookmarked
    if payload.in_revision_list is not None:
        prog.in_revision_list = payload.in_revision_list
    if payload.notes is not None:
        prog.notes = payload.notes.strip() or None
    if payload.last_language is not None:
        prog.last_language = payload.last_language
    if payload.last_code_draft is not None:
        prog.last_code_draft = payload.last_code_draft

    if not was_solved and prog.status == "solved":
        record_student_activity(
            db=db,
            student_id=current_user.user_id,
            activity_type="study_session",
            title=f"Solved DSA problem: {prob.title}",
            description=f"{prob.topic} ({prob.difficulty})",
            entity_type="dsa_problem",
            entity_id=prob.id,
            commit=False,
        )

    db.commit()
    db.refresh(prog)
    return DSAProblemResponse(
        id=prob.id,
        title=prob.title,
        slug=prob.slug,
        topic=prob.topic,
        difficulty=prob.difficulty,  # type: ignore[arg-type]
        statement=prob.statement,
        examples=[DSAExample.model_validate(e) for e in (prob.examples or [])],
        constraints=[str(c) for c in (prob.constraints or [])],
        hints=[str(h) for h in (prob.hints or [])],
        editorial=prob.editorial,
        python_solution=prob.python_solution,
        java_solution=prob.java_solution,
        external_practice_url=prob.external_practice_url,
        status=prog.status,  # type: ignore[arg-type]
        is_bookmarked=prog.is_bookmarked,
        in_revision_list=prog.in_revision_list,
        notes=prog.notes,
        last_language=prog.last_language,
        last_code_draft=prog.last_code_draft,
        solved_at=prog.solved_at,
    )


def get_placement_overview(
    db: Session, current_user: AuthenticatedUser
) -> PlacementOverviewResponse:
    profile_service.get_or_create_student_profile(db, current_user)
    goal = db.scalar(
        select(PlacementGoal).where(PlacementGoal.student_id == current_user.user_id)
    )
    if goal is None:
        goal_resp = PlacementGoalResponse(
            target_role="Software Engineer",
            target_companies=[],
            daily_dsa_goal=2,
            resume_status="not_started",
            target_deadline=None,
        )
    else:
        goal_resp = PlacementGoalResponse(
            target_role=goal.target_role,
            target_companies=[str(c) for c in (goal.target_companies or [])],
            daily_dsa_goal=goal.daily_dsa_goal,
            resume_status=goal.resume_status,
            target_deadline=goal.target_deadline,
        )

    apps = list(
        db.scalars(
            select(JobApplication)
            .where(JobApplication.student_id == current_user.user_id)
            .order_by(desc(JobApplication.updated_at))
        ).all()
    )
    checklist = list(
        db.scalars(
            select(PlacementChecklistItem)
            .where(PlacementChecklistItem.student_id == current_user.user_id)
            .order_by(PlacementChecklistItem.category.asc(), PlacementChecklistItem.title.asc())
        ).all()
    )
    skills = list(
        db.scalars(
            select(StudentSkill)
            .where(StudentSkill.student_id == current_user.user_id)
            .order_by(StudentSkill.name.asc())
        ).all()
    )

    return PlacementOverviewResponse(
        goal=goal_resp,
        applications=[
            JobApplicationResponse(
                id=a.id,
                company_name=a.company_name,
                job_role=a.job_role,
                status=a.status,
                application_date=a.application_date,
                interview_round=a.interview_round,
                interview_date=a.interview_date,
                notes=a.notes,
                created_at=a.created_at,
                updated_at=a.updated_at,
            )
            for a in apps
        ],
        checklist=[
            ChecklistItemResponse(
                id=c.id, category=c.category, title=c.title, is_completed=c.is_completed
            )
            for c in checklist
        ],
        skills=[
            StudentSkillResponse(
                id=s.id,
                name=s.name,
                category=s.category,
                proficiency=s.proficiency,
                needs_improvement=s.needs_improvement,
            )
            for s in skills
        ],
        dsa_stats=get_dsa_stats(db, current_user.user_id),
    )


def upsert_placement_goal(
    db: Session, current_user: AuthenticatedUser, payload: PlacementGoalUpdateRequest
) -> PlacementGoalResponse:
    profile_service.get_or_create_student_profile(db, current_user)
    goal = db.scalar(
        select(PlacementGoal).where(PlacementGoal.student_id == current_user.user_id)
    )
    if goal is None:
        goal = PlacementGoal(student_id=current_user.user_id)
        db.add(goal)
    goal.target_role = payload.target_role.strip()
    goal.target_companies = [c.strip() for c in payload.target_companies if c.strip()]
    goal.daily_dsa_goal = payload.daily_dsa_goal
    goal.resume_status = payload.resume_status
    goal.target_deadline = payload.target_deadline
    db.commit()
    db.refresh(goal)
    return PlacementGoalResponse(
        target_role=goal.target_role,
        target_companies=[str(c) for c in (goal.target_companies or [])],
        daily_dsa_goal=goal.daily_dsa_goal,
        resume_status=goal.resume_status,
        target_deadline=goal.target_deadline,
    )


def create_job_application(
    db: Session, current_user: AuthenticatedUser, payload: JobApplicationCreateRequest
) -> JobApplicationResponse:
    profile_service.get_or_create_student_profile(db, current_user)
    app_row = JobApplication(
        student_id=current_user.user_id,
        company_name=payload.company_name.strip(),
        job_role=payload.job_role.strip(),
        status=payload.status,
        application_date=payload.application_date,
        interview_round=payload.interview_round,
        interview_date=payload.interview_date,
        notes=payload.notes,
    )
    db.add(app_row)
    db.commit()
    db.refresh(app_row)
    return JobApplicationResponse(
        id=app_row.id,
        company_name=app_row.company_name,
        job_role=app_row.job_role,
        status=app_row.status,
        application_date=app_row.application_date,
        interview_round=app_row.interview_round,
        interview_date=app_row.interview_date,
        notes=app_row.notes,
        created_at=app_row.created_at,
        updated_at=app_row.updated_at,
    )


def update_job_application(
    db: Session,
    current_user: AuthenticatedUser,
    app_id: UUID,
    payload: JobApplicationUpdateRequest,
) -> JobApplicationResponse:
    row = db.scalar(
        select(JobApplication).where(
            JobApplication.id == app_id, JobApplication.student_id == current_user.user_id
        )
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, val)
    db.commit()
    db.refresh(row)
    return JobApplicationResponse(
        id=row.id,
        company_name=row.company_name,
        job_role=row.job_role,
        status=row.status,
        application_date=row.application_date,
        interview_round=row.interview_round,
        interview_date=row.interview_date,
        notes=row.notes,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def delete_job_application(
    db: Session, current_user: AuthenticatedUser, app_id: UUID
) -> None:
    row = db.scalar(
        select(JobApplication).where(
            JobApplication.id == app_id, JobApplication.student_id == current_user.user_id
        )
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    db.delete(row)
    db.commit()


def add_checklist_item(
    db: Session, current_user: AuthenticatedUser, payload: ChecklistItemCreateRequest
) -> ChecklistItemResponse:
    profile_service.get_or_create_student_profile(db, current_user)
    item = PlacementChecklistItem(
        student_id=current_user.user_id,
        category=payload.category,
        title=payload.title.strip(),
        is_completed=False,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return ChecklistItemResponse(
        id=item.id, category=item.category, title=item.title, is_completed=item.is_completed
    )


def toggle_checklist_item(
    db: Session, current_user: AuthenticatedUser, item_id: UUID, is_completed: bool
) -> ChecklistItemResponse:
    item = db.scalar(
        select(PlacementChecklistItem).where(
            PlacementChecklistItem.id == item_id,
            PlacementChecklistItem.student_id == current_user.user_id,
        )
    )
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Checklist item not found.")
    item.is_completed = is_completed
    db.commit()
    db.refresh(item)
    return ChecklistItemResponse(
        id=item.id, category=item.category, title=item.title, is_completed=item.is_completed
    )


def add_student_skill(
    db: Session, current_user: AuthenticatedUser, payload: StudentSkillCreateRequest
) -> StudentSkillResponse:
    profile_service.get_or_create_student_profile(db, current_user)
    existing = db.scalar(
        select(StudentSkill).where(
            StudentSkill.student_id == current_user.user_id,
            StudentSkill.name == payload.name.strip(),
        )
    )
    if existing:
        existing.category = payload.category
        existing.proficiency = payload.proficiency
        existing.needs_improvement = payload.needs_improvement
        db.commit()
        db.refresh(existing)
        skill = existing
    else:
        skill = StudentSkill(
            student_id=current_user.user_id,
            name=payload.name.strip(),
            category=payload.category.strip(),
            proficiency=payload.proficiency,
            needs_improvement=payload.needs_improvement,
        )
        db.add(skill)
        db.commit()
        db.refresh(skill)
    return StudentSkillResponse(
        id=skill.id,
        name=skill.name,
        category=skill.category,
        proficiency=skill.proficiency,
        needs_improvement=skill.needs_improvement,
    )


def delete_student_skill(
    db: Session, current_user: AuthenticatedUser, skill_id: UUID
) -> None:
    skill = db.scalar(
        select(StudentSkill).where(
            StudentSkill.id == skill_id, StudentSkill.student_id == current_user.user_id
        )
    )
    if skill is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found.")
    db.delete(skill)
    db.commit()
