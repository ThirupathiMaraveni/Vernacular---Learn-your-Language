"""Classroom session management routes (minimal student info policy)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import Classroom, Lesson, User
from app.schemas.api import ClassroomCreateRequest, ClassroomOut

router = APIRouter(prefix="/api/classrooms", tags=["Classrooms"])


@router.get("", response_model=list[ClassroomOut])
def list_classrooms(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Classroom).order_by(desc(Classroom.created_at))
    if current_user.role != "admin":
        stmt = stmt.where(Classroom.teacher_id == current_user.id)
    classrooms = db.scalars(stmt).all()

    results: list[ClassroomOut] = []
    for c in classrooms:
        count = db.scalar(select(func.count(Lesson.id)).where(Lesson.classroom_id == c.id)) or 0
        results.append(
            ClassroomOut(
                id=c.id,
                teacher_id=c.teacher_id,
                name=c.name,
                grade_level=c.grade_level,
                subject=c.subject,
                teaching_language=c.teaching_language,
                target_language=c.target_language,
                description=c.description,
                lesson_count=int(count),
                created_at=c.created_at,
            )
        )
    return results


@router.post("", response_model=ClassroomOut, status_code=status.HTTP_201_CREATED)
def create_classroom(
    payload: ClassroomCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = Classroom(
        teacher_id=current_user.id,
        name=payload.name.strip(),
        grade_level=payload.grade_level.strip(),
        subject=payload.subject.strip(),
        teaching_language=payload.teaching_language,
        target_language=payload.target_language,
        description=payload.description.strip(),
    )
    db.add(classroom)
    db.commit()
    db.refresh(classroom)
    return ClassroomOut(
        id=classroom.id,
        teacher_id=classroom.teacher_id,
        name=classroom.name,
        grade_level=classroom.grade_level,
        subject=classroom.subject,
        teaching_language=classroom.teaching_language,
        target_language=classroom.target_language,
        description=classroom.description,
        lesson_count=0,
        created_at=classroom.created_at,
    )


@router.delete("/{classroom_id}")
def delete_classroom(
    classroom_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = db.get(Classroom, classroom_id)
    if not classroom or (classroom.teacher_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Classroom not found.")
    db.delete(classroom)
    db.commit()
    return {"deleted": True, "id": classroom_id}
