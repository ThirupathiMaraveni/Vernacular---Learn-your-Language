"""10-step modular AI translation and quality pipeline."""

from __future__ import annotations

import json
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.models.entities import (
    FlaggedOutput,
    Lesson,
    QualityAssessment,
    TranslationRecord,
    TranslationSentence,
)
from app.services.language_detect import LanguageDetectionResult, detect_language
from app.services.preprocessor import PreprocessResult, preprocess_content
from app.services.quality_assessor import OverallQualityResult, assess_translation_quality
from app.services.translator import resolve_translation_provider


@dataclass(frozen=True)
class PipelineExecutionResult:
    source_text: str
    normalized_text: str
    translated_text: str
    detected_source_language: str
    language_detection: LanguageDetectionResult
    source_language: str
    target_language: str
    provider_name: str
    provider_mode: str
    demo_notice: str | None
    preprocess: PreprocessResult
    quality: OverallQualityResult
    pipeline_version: str


def run_translation_pipeline(
    text: str,
    target_language: str,
    source_language: str = "auto",
    preferred_provider: str | None = None,
    pedagogical_mode: bool = True,
    settings: Settings | None = None,
) -> PipelineExecutionResult:
    """Execute Steps 1–7 of the translation pipeline without side effects (pure & testable)."""
    cfg = settings or get_settings()

    # Step 1 & 2: Accept input and detect source language
    detection = detect_language(text)
    resolved_source = detection.language_code if source_language == "auto" else source_language
    if resolved_source == "unknown":
        resolved_source = "en"

    # Step 3 & 5: Normalize, expand classroom abbreviations (when pedagogical_mode=True), split sentences
    prep = preprocess_content(text, expand_abbreviations=pedagogical_mode)

    # Step 4: Translate sentence-by-sentence via configured provider
    provider = resolve_translation_provider(preferred_provider=preferred_provider, settings=cfg)
    sentence_pairs: list[dict] = []
    translated_sentences: list[str] = []
    demo_notice: str | None = None
    actual_provider_name = provider.name
    actual_provider_mode = provider.mode

    for sentence in prep.sentences:
        try:
            out = provider.translate(
                sentence,
                source_lang=resolved_source,
                target_lang=target_language,
                pedagogical_mode=pedagogical_mode,
            )
        except Exception:
            # If auto-selected live provider errors out, fall back transparently to Demo Mode
            if (preferred_provider or cfg.translation_provider) == "auto":
                demo = resolve_translation_provider("demo", settings=cfg)
                out = demo.translate(sentence, resolved_source, target_language, pedagogical_mode=pedagogical_mode)
                demo_notice = "Live provider unavailable; fell back transparently to Demo Mode."
            else:
                raise
        actual_provider_name = out.provider_name
        actual_provider_mode = out.provider_mode
        if out.demo_notice:
            demo_notice = demo_notice or out.demo_notice
        translated_sentences.append(out.translated_text)
        sentence_pairs.append(
            {
                "source": sentence,
                "translated": out.translated_text,
                "model_confidence": out.model_confidence,
                "untranslated_tokens": list(out.untranslated_tokens),
            }
        )

    # Step 6 & 7: Multi-signal quality assessment and sentence-level flagging
    quality = assess_translation_quality(
        sentence_pairs=sentence_pairs,
        source_lang=resolved_source,
        target_lang=target_language,
        detected_source_lang=detection.language_code,
        language_detection_confidence=detection.confidence,
        settings=cfg,
    )

    return PipelineExecutionResult(
        source_text=text,
        normalized_text=prep.normalized_text,
        translated_text=" ".join(translated_sentences).strip(),
        detected_source_language=detection.language_code,
        language_detection=detection,
        source_language=resolved_source,
        target_language=target_language,
        provider_name=actual_provider_name,
        provider_mode=actual_provider_mode,
        demo_notice=demo_notice,
        preprocess=prep,
        quality=quality,
        pipeline_version="v1.0-pedagogical" if pedagogical_mode else "v1.0-raw-baseline",
    )


def persist_pipeline_result(
    db: Session,
    result: PipelineExecutionResult,
    user_id: str | None = None,
    lesson_id: str | None = None,
    input_type: str = "text",
) -> TranslationRecord:
    """Step 10: Persist translation record, sentences, quality assessment, and flagged outputs."""
    record = TranslationRecord(
        lesson_id=lesson_id,
        user_id=user_id,
        source_text=result.source_text,
        translated_text=result.translated_text,
        detected_source_language=result.detected_source_language,
        source_language=result.source_language,
        target_language=result.target_language,
        provider_name=result.provider_name,
        provider_mode=result.provider_mode,
        pipeline_version=result.pipeline_version,
        input_type=input_type,
    )
    db.add(record)
    db.flush()

    sentence_models: list[TranslationSentence] = []
    for s in result.quality.sentence_results:
        sent_row = TranslationSentence(
            translation_record_id=record.id,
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
            review_status="approved" if not s.is_flagged else "pending",
        )
        db.add(sent_row)
        db.flush()
        sentence_models.append(sent_row)

        if s.is_flagged:
            db.add(
                FlaggedOutput(
                    translation_record_id=record.id,
                    sentence_id=sent_row.id,
                    flag_type=s.flag_type or "quality_review",
                    severity="RED" if s.status_badge == "RED" else "YELLOW",
                    reason=s.uncertainty_reason,
                    ambiguous_span=", ".join(s.ambiguous_spans),
                    resolved=False,
                )
            )

    human_review_status = (
        "pending"
        if result.quality.flagged_sentence_count > 0 or result.quality.status_badge in ("YELLOW", "RED")
        else "not_required"
    )
    qa = QualityAssessment(
        translation_record_id=record.id,
        assessment_available=result.quality.assessment_available,
        unavailable_reason=result.quality.unavailable_reason,
        overall_quality_score=result.quality.overall_quality_score,
        model_confidence_score=result.quality.model_confidence_score,
        consistency_score=result.quality.consistency_score,
        language_detection_score=result.quality.language_detection_score,
        status_badge=result.quality.status_badge,
        flagged_sentence_count=result.quality.flagged_sentence_count,
        total_sentence_count=result.quality.total_sentence_count,
        ambiguous_expressions_json=json.dumps(result.quality.ambiguous_expressions),
        signals_json=json.dumps(result.quality.signals),
        human_review_status=human_review_status,
    )
    db.add(qa)

    if lesson_id:
        lesson = db.get(Lesson, lesson_id)
        if lesson:
            lesson.translated_text = result.translated_text
            lesson.latest_translation_id = record.id
            lesson.status = "in_review" if result.quality.flagged_sentence_count > 0 else "approved"

    db.commit()
    db.refresh(record)
    return record
