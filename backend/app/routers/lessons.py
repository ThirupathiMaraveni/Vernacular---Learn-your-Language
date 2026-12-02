"""Lesson Library & Classroom lesson persistence, search, filtering, editing, and reuse."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import Classroom, Lesson, QualityAssessment, TranslationRecord, User
from app.schemas.api import LessonCreateRequest, LessonOut, LessonUpdateRequest
from app.services.pipeline import persist_pipeline_result, run_translation_pipeline

router = APIRouter(prefix="/api/lessons", tags=["Lessons"])


def _lesson_to_out(lesson: Lesson, db: Session) -> LessonOut:
    qa = None
    if lesson.latest_translation_id:
        qa = db.scalar(
            select(QualityAssessment).where(QualityAssessment.translation_record_id == lesson.latest_translation_id)
        )
    return LessonOut(
        id=lesson.id,
        classroom_id=lesson.classroom_id,
        teacher_id=lesson.teacher_id,
        title=lesson.title,
        description=lesson.description,
        source_language=lesson.source_language,
        target_language=lesson.target_language,
        source_text=lesson.source_text,
        translated_text=lesson.translated_text,
        status=lesson.status,
        latest_translation_id=lesson.latest_translation_id,
        quality_badge=qa.status_badge if qa else None,
        quality_score=qa.overall_quality_score if qa else None,
        flagged_count=qa.flagged_sentence_count if qa else 0,
        created_at=lesson.created_at,
        updated_at=lesson.updated_at,
    )


@router.get("", response_model=list[LessonOut])
def list_lessons(
    search: str | None = Query(default=None),
    target_language: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    classroom_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Lesson).order_by(desc(Lesson.updated_at))
    if current_user.role != "admin":
        stmt = stmt.where(Lesson.teacher_id == current_user.id)
    if target_language:
        stmt = stmt.where(Lesson.target_language == target_language.strip().lower())
    if status_filter:
        stmt = stmt.where(Lesson.status == status_filter.strip().lower())
    if classroom_id:
        stmt = stmt.where(Lesson.classroom_id == classroom_id)
    if search and search.strip():
        q = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Lesson.title.ilike(q),
                Lesson.description.ilike(q),
                Lesson.source_text.ilike(q),
                Lesson.translated_text.ilike(q),
            )
        )
    lessons = db.scalars(stmt).all()
    return [_lesson_to_out(item, db) for item in lessons]


@router.post("", response_model=LessonOut, status_code=status.HTTP_201_CREATED)
def create_lesson(
    payload: LessonCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.classroom_id:
        classroom = db.get(Classroom, payload.classroom_id)
        if not classroom or (classroom.teacher_id != current_user.id and current_user.role != "admin"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Classroom not found.")

    lesson = Lesson(
        classroom_id=payload.classroom_id,
        teacher_id=current_user.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        source_language=payload.source_language,
        target_language=payload.target_language,
        source_text=payload.source_text.strip(),
        translated_text="",
        status="draft",
    )
    db.add(lesson)
    db.commit()
    db.refresh(lesson)

    if payload.auto_translate:
        result = run_translation_pipeline(
            text=lesson.source_text,
            target_language=lesson.target_language,
            source_language=lesson.source_language,
            pedagogical_mode=True,
        )
        persist_pipeline_result(db=db, result=result, user_id=current_user.id, lesson_id=lesson.id, input_type="text")
        db.refresh(lesson)

    return _lesson_to_out(lesson, db)


@router.get("/{lesson_id}", response_model=LessonOut)
def get_lesson(
    lesson_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson = db.get(Lesson, lesson_id)
    if not lesson or (lesson.teacher_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")
    return _lesson_to_out(lesson, db)


@router.patch("/{lesson_id}", response_model=LessonOut)
def update_lesson(
    lesson_id: str,
    payload: LessonUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson = db.get(Lesson, lesson_id)
    if not lesson or (lesson.teacher_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")

    if payload.title is not None:
        lesson.title = payload.title.strip()
    if payload.description is not None:
        lesson.description = payload.description.strip()
    if payload.source_text is not None:
        lesson.source_text = payload.source_text.strip()
    if payload.translated_text is not None:
        lesson.translated_text = payload.translated_text.strip()
    if payload.target_language is not None:
        lesson.target_language = payload.target_language
    if payload.status is not None:
        lesson.status = payload.status

    db.commit()

    if payload.retranslate:
        result = run_translation_pipeline(
            text=lesson.source_text,
            target_language=lesson.target_language,
            source_language=lesson.source_language,
            pedagogical_mode=True,
        )
        persist_pipeline_result(db=db, result=result, user_id=current_user.id, lesson_id=lesson.id, input_type="text")

    db.refresh(lesson)
    return _lesson_to_out(lesson, db)


@router.post("/{lesson_id}/reuse", response_model=LessonOut, status_code=status.HTTP_201_CREATED)
def reuse_lesson(
    lesson_id: str,
    classroom_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Duplicate an approved lesson and its latest translation into a new classroom or draft."""
    source_lesson = db.get(Lesson, lesson_id)
    if not source_lesson or (source_lesson.teacher_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")

    cloned = Lesson(
        classroom_id=classroom_id if classroom_id is not None else source_lesson.classroom_id,
        teacher_id=current_user.id,
        title=f"{source_lesson.title} (Reused)",
        description=source_lesson.description,
        source_language=source_lesson.source_language,
        target_language=source_lesson.target_language,
        source_text=source_lesson.source_text,
        translated_text=source_lesson.translated_text,
        status="approved" if source_lesson.status == "approved" else "draft",
        latest_translation_id=source_lesson.latest_translation_id,
    )
    db.add(cloned)
    db.commit()
    db.refresh(cloned)
    return _lesson_to_out(cloned, db)


@router.delete("/{lesson_id}")
def delete_lesson(
    lesson_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson = db.get(Lesson, lesson_id)
    if not lesson or (lesson.teacher_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")
    db.delete(lesson)
    db.commit()
    return {"deleted": True, "id": lesson_id}
