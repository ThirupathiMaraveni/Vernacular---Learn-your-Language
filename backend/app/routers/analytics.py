"""Real database-backed analytics for Teacher Dashboard & Admin Analytics."""

from __future__ import annotations

from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.languages import get_language_spec
from app.core.security import get_current_user
from app.models.entities import (
    Classroom,
    FlaggedOutput,
    Lesson,
    QualityAssessment,
    TeacherReview,
    TranslationRecord,
    User,
)

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview")
def get_analytics_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    is_admin = current_user.role == "admin"

    lesson_stmt = select(Lesson)
    trans_stmt = (
        select(TranslationRecord)
        .options(joinedload(TranslationRecord.quality_assessment))
        .order_by(desc(TranslationRecord.created_at))
    )
    classroom_stmt = select(Classroom)

    if not is_admin:
        lesson_stmt = lesson_stmt.where(Lesson.teacher_id == current_user.id)
        trans_stmt = trans_stmt.where(TranslationRecord.user_id == current_user.id)
        classroom_stmt = classroom_stmt.where(Classroom.teacher_id == current_user.id)

    lessons = db.scalars(lesson_stmt).all()
    translations = db.scalars(trans_stmt).unique().all()
    classrooms = db.scalars(classroom_stmt).all()

    total_lessons = len(lessons)
    total_translations = len(translations)

    qa_scores: list[float] = []
    flagged_translations = 0
    review_required_count = 0
    review_completed_count = 0
    status_counts = {"GREEN": 0, "YELLOW": 0, "RED": 0, "UNAVAILABLE": 0}
    language_stats: dict[str, dict] = defaultdict(
        lambda: {"language_code": "", "language_name": "", "translations": 0, "flagged": 0, "scores": []}
    )
    daily_buckets: dict[str, dict] = defaultdict(lambda: {"date": "", "translations": 0, "flagged": 0, "scores": []})

    for rec in translations:
        qa = rec.quality_assessment
        lang_code = rec.target_language
        spec = get_language_spec(lang_code)
        lang_entry = language_stats[lang_code]
        lang_entry["language_code"] = lang_code
        lang_entry["language_name"] = spec.name if spec else lang_code
        lang_entry["translations"] += 1

        day_key = rec.created_at.strftime("%Y-%m-%d")
        day_entry = daily_buckets[day_key]
        day_entry["date"] = day_key
        day_entry["translations"] += 1

        is_flagged_rec = False
        if qa:
            status_counts[qa.status_badge] = status_counts.get(qa.status_badge, 0) + 1
            if qa.assessment_available and qa.overall_quality_score is not None:
                qa_scores.append(qa.overall_quality_score)
                lang_entry["scores"].append(qa.overall_quality_score)
                day_entry["scores"].append(qa.overall_quality_score)
            if qa.flagged_sentence_count > 0 or qa.status_badge in ("YELLOW", "RED"):
                is_flagged_rec = True
            if qa.human_review_status in ("pending", "completed"):
                review_required_count += 1
                if qa.human_review_status == "completed":
                    review_completed_count += 1
        if is_flagged_rec:
            flagged_translations += 1
            lang_entry["flagged"] += 1
            day_entry["flagged"] += 1

    avg_quality = round((sum(qa_scores) / len(qa_scores)) * 100, 1) if qa_scores else None
    flagged_rate = round((flagged_translations / total_translations) * 100, 1) if total_translations > 0 else 0.0
    review_completion_rate = (
        round((review_completed_count / review_required_count) * 100, 1) if review_required_count > 0 else 100.0
    )

    language_usage = []
    for entry in language_stats.values():
        scores = entry.pop("scores")
        entry["avg_quality_pct"] = round((sum(scores) / len(scores)) * 100, 1) if scores else None
        language_usage.append(entry)
    language_usage.sort(key=lambda x: x["translations"], reverse=True)

    timeline = []
    for day_key in sorted(daily_buckets.keys()):
        entry = daily_buckets[day_key]
        scores = entry.pop("scores")
        entry["avg_quality_pct"] = round((sum(scores) / len(scores)) * 100, 1) if scores else None
        timeline.append(entry)

    recent_activity = []
    for rec in translations[:8]:
        qa = rec.quality_assessment
        tgt_spec = get_language_spec(rec.target_language)
        recent_activity.append(
            {
                "id": rec.id,
                "source_preview": rec.source_text[:90] + ("..." if len(rec.source_text) > 90 else ""),
                "target_language": rec.target_language,
                "target_language_name": tgt_spec.name if tgt_spec else rec.target_language,
                "provider_mode": rec.provider_mode,
                "input_type": rec.input_type,
                "status_badge": qa.status_badge if qa else "UNAVAILABLE",
                "quality_score": qa.overall_quality_score if qa else None,
                "human_review_status": qa.human_review_status if qa else "not_required",
                "created_at": rec.created_at,
            }
        )

    total_flags = db.scalar(select(FlaggedOutput))
    _ = total_flags  # keep imports clean

    review_stmt = select(TeacherReview)
    if not is_admin:
        review_stmt = review_stmt.where(TeacherReview.reviewer_id == current_user.id)
    total_reviews = len(db.scalars(review_stmt).all())

    return {
        "scope": "all_platform" if is_admin else "teacher_workspace",
        "total_classrooms": len(classrooms),
        "total_lessons_translated": total_lessons,
        "total_translations_generated": total_translations,
        "average_quality_pct": avg_quality,
        "flagged_translation_pct": flagged_rate,
        "human_review_completion_rate": review_completion_rate,
        "total_teacher_reviews": total_reviews,
        "status_distribution": status_counts,
        "language_usage": language_usage,
        "performance_over_time": timeline,
        "recent_activity": recent_activity,
    }
