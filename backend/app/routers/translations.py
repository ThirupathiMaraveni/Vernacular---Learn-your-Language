"""Translation workspace, live preview, history, and teacher human-review endpoints."""

from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.languages import list_supported_languages
from app.core.security import get_current_user
from app.models.entities import (
    FlaggedOutput,
    Lesson,
    QualityAssessment,
    TeacherReview,
    TranslationRecord,
    TranslationSentence,
    User,
)
from app.schemas.api import (
    QualityAssessmentOut,
    SentenceOut,
    SentenceReviewRequest,
    TranslationRequest,
    TranslationResponse,
)
from app.services.pipeline import persist_pipeline_result, run_translation_pipeline

router = APIRouter(prefix="/api/translations", tags=["Translations"])

STATUS_SUMMARIES = {
    "GREEN": "High confidence – translation can be used.",
    "YELLOW": "Moderate confidence – review recommended.",
    "RED": "Low confidence – human verification required.",
    "UNAVAILABLE": "Quality assessment unavailable",
}


def _record_to_response(record: TranslationRecord, demo_notice: str | None = None) -> TranslationResponse:
    qa = record.quality_assessment
    if qa:
        quality_out = QualityAssessmentOut(
            assessment_available=qa.assessment_available,
            unavailable_reason=qa.unavailable_reason,
            overall_quality_score=qa.overall_quality_score,
            model_confidence_score=qa.model_confidence_score,
            consistency_score=qa.consistency_score,
            language_detection_score=qa.language_detection_score,
            status_badge=qa.status_badge,
            status_summary=STATUS_SUMMARIES.get(qa.status_badge, "Quality assessment unavailable"),
            flagged_sentence_count=qa.flagged_sentence_count,
            total_sentence_count=qa.total_sentence_count,
            ambiguous_expressions=json.loads(qa.ambiguous_expressions_json or "[]"),
            signals=json.loads(qa.signals_json or "{}"),
            human_review_status=qa.human_review_status,
        )
    else:
        quality_out = QualityAssessmentOut(
            assessment_available=False,
            unavailable_reason="Quality assessment unavailable",
            overall_quality_score=None,
            model_confidence_score=None,
            consistency_score=None,
            language_detection_score=None,
            status_badge="UNAVAILABLE",
            status_summary="Quality assessment unavailable",
            flagged_sentence_count=0,
            total_sentence_count=len(record.sentences),
            ambiguous_expressions=[],
            signals={},
            human_review_status="not_required",
        )

    sentences_out = [
        SentenceOut(
            id=s.id,
            sentence_index=s.sentence_index,
            source_sentence=s.source_sentence,
            raw_translated_sentence=s.raw_translated_sentence,
            final_translated_sentence=s.final_translated_sentence,
            target_script_valid=s.target_script_valid,
            length_ratio=s.length_ratio,
            numeric_match=s.numeric_match,
            confidence_score=s.confidence_score,
            quality_score=s.quality_score,
            status_badge=s.status_badge,
            is_flagged=s.is_flagged,
            uncertainty_reason=s.uncertainty_reason,
            review_status=s.review_status,
        )
        for s in sorted(record.sentences, key=lambda x: x.sentence_index)
    ]

    if demo_notice is None and record.provider_mode == "demo":
        demo_notice = (
            "Demo Mode active: using curated primary-school glossary. Configure OPENAI_API_KEY or GEMINI_API_KEY in .env for live neural MT."
        )

    return TranslationResponse(
        id=record.id,
        source_text=record.source_text,
        normalized_text=record.source_text,
        translated_text=record.translated_text,
        detected_source_language=record.detected_source_language,
        source_language=record.source_language,
        target_language=record.target_language,
        provider_name=record.provider_name,
        provider_mode=record.provider_mode,
        demo_notice=demo_notice,
        pipeline_version=record.pipeline_version,
        input_type=record.input_type,
        quality=quality_out,
        sentences=sentences_out,
        created_at=record.created_at,
    )


@router.get("/languages")
def get_supported_languages():
    settings = get_settings()
    live_providers = []
    if settings.openai_api_key:
        live_providers.append("openai")
    if settings.gemini_api_key:
        live_providers.append("gemini")
    if settings.libretranslate_url:
        live_providers.append("libretranslate")
    if settings.translation_provider in ("auto", "google", "google-translate", "public"):
        live_providers.append("google-translate")
    return {
        "languages": list_supported_languages(),
        "active_provider_setting": settings.translation_provider,
        "live_providers_configured": live_providers,
        "demo_mode_default": settings.translation_provider == "demo",
    }


def _pipeline_result_to_response(result, input_type: str) -> TranslationResponse:
    q = result.quality
    return TranslationResponse(
        id=None,
        source_text=result.source_text,
        normalized_text=result.normalized_text,
        translated_text=result.translated_text,
        detected_source_language=result.detected_source_language,
        source_language=result.source_language,
        target_language=result.target_language,
        provider_name=result.provider_name,
        provider_mode=result.provider_mode,
        demo_notice=result.demo_notice,
        pipeline_version=result.pipeline_version,
        input_type=input_type,
        quality=QualityAssessmentOut(
            assessment_available=q.assessment_available,
            unavailable_reason=q.unavailable_reason,
            overall_quality_score=q.overall_quality_score,
            model_confidence_score=q.model_confidence_score,
            consistency_score=q.consistency_score,
            language_detection_score=q.language_detection_score,
            status_badge=q.status_badge,
            status_summary=q.status_summary,
            flagged_sentence_count=q.flagged_sentence_count,
            total_sentence_count=q.total_sentence_count,
            ambiguous_expressions=q.ambiguous_expressions,
            signals=q.signals,
            human_review_status="pending" if q.flagged_sentence_count > 0 else "not_required",
        ),
        sentences=[
            SentenceOut(
                id=None,
                sentence_index=s.sentence_index,
                source_sentence=s.source_sentence,
                raw_translated_sentence=s.translated_sentence,
                final_translated_sentence=s.translated_sentence,
                target_script_valid=s.target_script_valid,
                length_ratio=s.length_ratio,
                numeric_match=s.numeric_match,
                confidence_score=s.confidence_score,
                quality_score=s.quality_score,
                status_badge=s.status_badge,
                is_flagged=s.is_flagged,
                uncertainty_reason=s.uncertainty_reason,
                review_status="pending" if s.is_flagged else "approved",
            )
            for s in q.sentence_results
        ],
    )


@router.post("/preview", response_model=TranslationResponse)
def preview_translation(payload: TranslationRequest):
    """Public landing-page live preview (ephemeral, non-persisted)."""
    if len(payload.text) > 600:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Landing preview is limited to 600 characters. Sign in to translate full lessons.",
        )
    try:
        result = run_translation_pipeline(
            text=payload.text,
            target_language=payload.target_language,
            source_language=payload.source_language,
            preferred_provider=payload.provider,
            pedagogical_mode=payload.pedagogical_mode,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return _pipeline_result_to_response(result, payload.input_type)


@router.post("", response_model=TranslationResponse, status_code=status.HTTP_201_CREATED)
def create_translation(
    payload: TranslationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.lesson_id:
        lesson = db.get(Lesson, payload.lesson_id)
        if not lesson or (lesson.teacher_id != current_user.id and current_user.role != "admin"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")

    try:
        result = run_translation_pipeline(
            text=payload.text,
            target_language=payload.target_language,
            source_language=payload.source_language,
            preferred_provider=payload.provider,
            pedagogical_mode=payload.pedagogical_mode,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if not payload.save_record:
        return _pipeline_result_to_response(result, payload.input_type)

    record = persist_pipeline_result(
        db=db,
        result=result,
        user_id=current_user.id,
        lesson_id=payload.lesson_id,
        input_type=payload.input_type,
    )
    loaded = db.scalar(
        select(TranslationRecord)
        .options(
            joinedload(TranslationRecord.sentences),
            joinedload(TranslationRecord.quality_assessment),
        )
        .where(TranslationRecord.id == record.id)
    )
    return _record_to_response(loaded, demo_notice=result.demo_notice)


@router.get("", response_model=list[TranslationResponse])
def list_translations(
    target_language: str | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = (
        select(TranslationRecord)
        .options(
            joinedload(TranslationRecord.sentences),
            joinedload(TranslationRecord.quality_assessment),
        )
        .order_by(desc(TranslationRecord.created_at))
        .limit(limit)
    )
    if current_user.role != "admin":
        stmt = stmt.where(TranslationRecord.user_id == current_user.id)
    if target_language:
        stmt = stmt.where(TranslationRecord.target_language == target_language.strip().lower())
    records = db.scalars(stmt).unique().all()
    return [_record_to_response(r) for r in records]


@router.get("/{record_id}", response_model=TranslationResponse)
def get_translation_detail(
    record_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = db.scalar(
        select(TranslationRecord)
        .options(
            joinedload(TranslationRecord.sentences),
            joinedload(TranslationRecord.quality_assessment),
        )
        .where(TranslationRecord.id == record_id)
    )
    if not record or (record.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Translation record not found.")
    return _record_to_response(record)


@router.post("/{record_id}/review", response_model=TranslationResponse)
def review_translation_sentence(
    record_id: str,
    payload: SentenceReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = db.scalar(
        select(TranslationRecord)
        .options(
            joinedload(TranslationRecord.sentences),
            joinedload(TranslationRecord.quality_assessment),
        )
        .where(TranslationRecord.id == record_id)
    )
    if not record or (record.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Translation record not found.")

    target_sentence = next((s for s in record.sentences if s.id == payload.sentence_id), None)
    if not target_sentence:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sentence not found in this translation.")

    original_text = target_sentence.final_translated_sentence
    if payload.action == "edit":
        if not payload.edited_translation or not payload.edited_translation.strip():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Edited translation cannot be empty.")
        target_sentence.final_translated_sentence = payload.edited_translation.strip()
        target_sentence.review_status = "edited"
        target_sentence.is_flagged = False
        target_sentence.status_badge = "GREEN"
    elif payload.action == "approve":
        target_sentence.review_status = "approved"
        target_sentence.is_flagged = False
        target_sentence.status_badge = "GREEN"
    else:  # reject
        target_sentence.review_status = "pending"
        target_sentence.is_flagged = True
        target_sentence.status_badge = "RED"

    # Update flagged outputs linked to this sentence
    flags = db.scalars(select(FlaggedOutput).where(FlaggedOutput.sentence_id == target_sentence.id)).all()
    for flag in flags:
        flag.resolved = payload.action in ("approve", "edit")
        flag.resolved_at = datetime.now(timezone.utc) if flag.resolved else None

    db.add(
        TeacherReview(
            translation_record_id=record.id,
            sentence_id=target_sentence.id,
            reviewer_id=current_user.id,
            original_translation=original_text,
            edited_translation=target_sentence.final_translated_sentence,
            action=payload.action,
            adequacy_rating=payload.adequacy_rating,
            reviewer_notes=payload.reviewer_notes.strip(),
        )
    )

    # Recompute combined translated text and review status
    ordered = sorted(record.sentences, key=lambda x: x.sentence_index)
    record.translated_text = " ".join(s.final_translated_sentence for s in ordered).strip()

    remaining_flagged = sum(1 for s in ordered if s.is_flagged)
    if record.quality_assessment:
        record.quality_assessment.flagged_sentence_count = remaining_flagged
        record.quality_assessment.human_review_status = "completed" if remaining_flagged == 0 else "pending"
        if remaining_flagged == 0 and record.quality_assessment.assessment_available:
            record.quality_assessment.status_badge = "GREEN"

    if record.lesson_id:
        lesson = db.get(Lesson, record.lesson_id)
        if lesson:
            lesson.translated_text = record.translated_text
            lesson.status = "approved" if remaining_flagged == 0 else "in_review"

    db.commit()
    db.refresh(record)
    reloaded = db.scalar(
        select(TranslationRecord)
        .options(
            joinedload(TranslationRecord.sentences),
            joinedload(TranslationRecord.quality_assessment),
        )
        .where(TranslationRecord.id == record.id)
    )
    return _record_to_response(reloaded)
