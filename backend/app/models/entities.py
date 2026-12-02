"""SQLAlchemy database models for all 10 required Vernacular tables."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="teacher", nullable=False)  # teacher | admin
    school_name: Mapped[str] = mapped_column(String(160), default="Primary School")
    preferred_language: Mapped[str] = mapped_column(String(16), default="en")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    reset_token_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    reset_token_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    classrooms: Mapped[list["Classroom"]] = relationship(back_populates="teacher", cascade="all, delete-orphan")
    lessons: Mapped[list["Lesson"]] = relationship(back_populates="teacher", cascade="all, delete-orphan")
    translations: Mapped[list["TranslationRecord"]] = relationship(back_populates="user")


class Classroom(Base):
    """Minimal student info policy: stores grade level and language preferences only, no student PII."""

    __tablename__ = "classrooms"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    grade_level: Mapped[str] = mapped_column(String(40), default="Grade 3", nullable=False)
    subject: Mapped[str] = mapped_column(String(80), default="General Science", nullable=False)
    teaching_language: Mapped[str] = mapped_column(String(16), default="en", nullable=False)
    target_language: Mapped[str] = mapped_column(String(16), default="te", nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    teacher: Mapped["User"] = relationship(back_populates="classrooms")
    lessons: Mapped[list["Lesson"]] = relationship(back_populates="classroom", cascade="all, delete-orphan")


class Lesson(Base):
    __tablename__ = "lessons"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    classroom_id: Mapped[str | None] = mapped_column(
        ForeignKey("classrooms.id", ondelete="SET NULL"), index=True, nullable=True
    )
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_language: Mapped[str] = mapped_column(String(16), default="en", nullable=False)
    target_language: Mapped[str] = mapped_column(String(16), default="hi", nullable=False)
    source_text: Mapped[str] = mapped_column(Text, nullable=False)
    translated_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False)  # draft | in_review | approved
    latest_translation_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    classroom: Mapped["Classroom | None"] = relationship(back_populates="lessons")
    teacher: Mapped["User"] = relationship(back_populates="lessons")
    translation_records: Mapped[list["TranslationRecord"]] = relationship(
        back_populates="lesson", cascade="all, delete-orphan"
    )


class TranslationRecord(Base):
    __tablename__ = "translation_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    lesson_id: Mapped[str | None] = mapped_column(
        ForeignKey("lessons.id", ondelete="SET NULL"), index=True, nullable=True
    )
    user_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    source_text: Mapped[str] = mapped_column(Text, nullable=False)
    translated_text: Mapped[str] = mapped_column(Text, nullable=False)
    detected_source_language: Mapped[str] = mapped_column(String(16), nullable=False)
    source_language: Mapped[str] = mapped_column(String(16), nullable=False)
    target_language: Mapped[str] = mapped_column(String(16), nullable=False)
    provider_name: Mapped[str] = mapped_column(String(64), nullable=False)
    provider_mode: Mapped[str] = mapped_column(String(24), default="demo", nullable=False)  # live | demo
    pipeline_version: Mapped[str] = mapped_column(String(32), default="v1.0-pedagogical", nullable=False)
    input_type: Mapped[str] = mapped_column(String(24), default="text", nullable=False)  # text | speech
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    lesson: Mapped["Lesson | None"] = relationship(back_populates="translation_records")
    user: Mapped["User | None"] = relationship(back_populates="translations")
    sentences: Mapped[list["TranslationSentence"]] = relationship(
        back_populates="translation_record", cascade="all, delete-orphan", order_by="TranslationSentence.sentence_index"
    )
    quality_assessment: Mapped["QualityAssessment | None"] = relationship(
        back_populates="translation_record", uselist=False, cascade="all, delete-orphan"
    )
    flagged_outputs: Mapped[list["FlaggedOutput"]] = relationship(
        back_populates="translation_record", cascade="all, delete-orphan"
    )
    reviews: Mapped[list["TeacherReview"]] = relationship(
        back_populates="translation_record", cascade="all, delete-orphan"
    )


class TranslationSentence(Base):
    __tablename__ = "translation_sentences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    translation_record_id: Mapped[str] = mapped_column(
        ForeignKey("translation_records.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sentence_index: Mapped[int] = mapped_column(Integer, nullable=False)
    source_sentence: Mapped[str] = mapped_column(Text, nullable=False)
    raw_translated_sentence: Mapped[str] = mapped_column(Text, nullable=False)
    final_translated_sentence: Mapped[str] = mapped_column(Text, nullable=False)
    target_script_valid: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    length_ratio: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    numeric_match: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    quality_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    status_badge: Mapped[str] = mapped_column(String(16), default="GREEN", nullable=False)  # GREEN|YELLOW|RED|UNAVAILABLE
    is_flagged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    uncertainty_reason: Mapped[str] = mapped_column(Text, default="", nullable=False)
    review_status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)  # pending|approved|edited
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    translation_record: Mapped["TranslationRecord"] = relationship(back_populates="sentences")


class QualityAssessment(Base):
    __tablename__ = "quality_assessments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    translation_record_id: Mapped[str] = mapped_column(
        ForeignKey("translation_records.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    assessment_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    unavailable_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    overall_quality_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    model_confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    consistency_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    language_detection_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    status_badge: Mapped[str] = mapped_column(String(16), default="GREEN", nullable=False)
    flagged_sentence_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_sentence_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    ambiguous_expressions_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    signals_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    human_review_status: Mapped[str] = mapped_column(
        String(24), default="not_required", nullable=False
    )  # not_required | pending | completed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    translation_record: Mapped["TranslationRecord"] = relationship(back_populates="quality_assessment")


class FlaggedOutput(Base):
    __tablename__ = "flagged_outputs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    translation_record_id: Mapped[str] = mapped_column(
        ForeignKey("translation_records.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sentence_id: Mapped[str] = mapped_column(
        ForeignKey("translation_sentences.id", ondelete="CASCADE"), index=True, nullable=False
    )
    flag_type: Mapped[str] = mapped_column(String(64), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), default="YELLOW", nullable=False)  # YELLOW | RED
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    ambiguous_span: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    resolved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    translation_record: Mapped["TranslationRecord"] = relationship(back_populates="flagged_outputs")


class TeacherReview(Base):
    __tablename__ = "teacher_reviews"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    translation_record_id: Mapped[str] = mapped_column(
        ForeignKey("translation_records.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sentence_id: Mapped[str | None] = mapped_column(
        ForeignKey("translation_sentences.id", ondelete="SET NULL"), index=True, nullable=True
    )
    reviewer_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    original_translation: Mapped[str] = mapped_column(Text, nullable=False)
    edited_translation: Mapped[str] = mapped_column(Text, nullable=False)
    action: Mapped[str] = mapped_column(String(24), nullable=False)  # approve | edit | reject
    adequacy_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1..5
    reviewer_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    translation_record: Mapped["TranslationRecord"] = relationship(back_populates="reviews")


class EvaluationDataset(Base):
    __tablename__ = "evaluation_datasets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_language: Mapped[str] = mapped_column(String(16), nullable=False)
    target_language: Mapped[str] = mapped_column(String(16), nullable=False)
    uploaded_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    item_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    items_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    results: Mapped[list["EvaluationResult"]] = relationship(back_populates="dataset", cascade="all, delete-orphan")


class EvaluationResult(Base):
    __tablename__ = "evaluation_results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    dataset_id: Mapped[str] = mapped_column(
        ForeignKey("evaluation_datasets.id", ondelete="CASCADE"), index=True, nullable=False
    )
    run_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    baseline_provider: Mapped[str] = mapped_column(String(64), nullable=False)
    pipeline_provider: Mapped[str] = mapped_column(String(64), nullable=False)
    baseline_bleu: Mapped[float] = mapped_column(Float, nullable=False)
    pipeline_bleu: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_chrf: Mapped[float] = mapped_column(Float, nullable=False)
    pipeline_chrf: Mapped[float] = mapped_column(Float, nullable=False)
    quality_flag_precision: Mapped[float | None] = mapped_column(Float, nullable=True)
    flagged_output_rate: Mapped[float] = mapped_column(Float, nullable=False)
    avg_human_adequacy: Mapped[float | None] = mapped_column(Float, nullable=True)
    item_results_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    dataset: Mapped["EvaluationDataset"] = relationship(back_populates="results")
