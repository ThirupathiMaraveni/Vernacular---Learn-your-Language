"""Pydantic validation schemas for all Vernacular REST endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.core.languages import SUPPORTED_LANGUAGES


def _validate_lang(code: str, allow_auto: bool = False) -> str:
    cleaned = code.strip().lower()
    if allow_auto and cleaned == "auto":
        return "auto"
    if cleaned not in SUPPORTED_LANGUAGES:
        raise ValueError(f"Unsupported language code '{code}'. Supported: {', '.join(SUPPORTED_LANGUAGES)}")
    return cleaned


# --- Auth ---
class UserRegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    school_name: str = Field(default="Primary School", max_length=160)
    preferred_language: str = Field(default="en", max_length=16)
    role: Literal["teacher", "admin"] = "teacher"

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return cleaned

    @field_validator("preferred_language")
    @classmethod
    def check_pref_lang(cls, v: str) -> str:
        return _validate_lang(v)


class UserLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)


class ResetPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    reset_token: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    school_name: str
    preferred_language: str
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Translation & Quality ---
class TranslationRequest(BaseModel):
    text: str = Field(min_length=1, max_length=8000)
    source_language: str = Field(default="auto", max_length=16)
    target_language: str = Field(default="te", max_length=16)
    provider: str | None = Field(default=None, max_length=32)
    pedagogical_mode: bool = True
    input_type: Literal["text", "speech"] = "text"
    lesson_id: str | None = None
    save_record: bool = True

    @field_validator("source_language")
    @classmethod
    def check_src_lang(cls, v: str) -> str:
        return _validate_lang(v, allow_auto=True)

    @field_validator("target_language")
    @classmethod
    def check_tgt_lang(cls, v: str) -> str:
        return _validate_lang(v, allow_auto=False)


class SentenceOut(BaseModel):
    id: str | None = None
    sentence_index: int
    source_sentence: str
    raw_translated_sentence: str
    final_translated_sentence: str
    target_script_valid: bool
    length_ratio: float
    numeric_match: bool
    confidence_score: float | None
    quality_score: float | None
    status_badge: str
    is_flagged: bool
    uncertainty_reason: str
    review_status: str


class QualityAssessmentOut(BaseModel):
    assessment_available: bool
    unavailable_reason: str | None
    overall_quality_score: float | None
    model_confidence_score: float | None
    consistency_score: float | None
    language_detection_score: float | None
    status_badge: str
    status_summary: str
    flagged_sentence_count: int
    total_sentence_count: int
    ambiguous_expressions: list[dict[str, str]]
    signals: dict
    human_review_status: str


class TranslationResponse(BaseModel):
    id: str | None = None
    source_text: str
    normalized_text: str
    translated_text: str
    detected_source_language: str
    source_language: str
    target_language: str
    provider_name: str
    provider_mode: str
    demo_notice: str | None = None
    pipeline_version: str
    input_type: str
    quality: QualityAssessmentOut
    sentences: list[SentenceOut]
    created_at: datetime | None = None


class SentenceReviewRequest(BaseModel):
    sentence_id: str
    action: Literal["approve", "edit", "reject"]
    edited_translation: str | None = Field(default=None, max_length=4000)
    adequacy_rating: int | None = Field(default=None, ge=1, le=5)
    reviewer_notes: str = Field(default="", max_length=1000)


# --- Classrooms & Lessons ---
class ClassroomCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=140)
    grade_level: str = Field(min_length=1, max_length=40)
    subject: str = Field(min_length=2, max_length=80)
    teaching_language: str = Field(default="en", max_length=16)
    target_language: str = Field(default="te", max_length=16)
    description: str = Field(default="", max_length=1000)

    @field_validator("teaching_language", "target_language")
    @classmethod
    def check_classroom_lang(cls, v: str) -> str:
        return _validate_lang(v)


class ClassroomOut(BaseModel):
    id: str
    teacher_id: str
    name: str
    grade_level: str
    subject: str
    teaching_language: str
    target_language: str
    description: str
    lesson_count: int = 0
    created_at: datetime


class LessonCreateRequest(BaseModel):
    classroom_id: str | None = None
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=1500)
    source_language: str = Field(default="en", max_length=16)
    target_language: str = Field(default="te", max_length=16)
    source_text: str = Field(min_length=1, max_length=8000)
    auto_translate: bool = True

    @field_validator("source_language")
    @classmethod
    def check_lesson_src(cls, v: str) -> str:
        return _validate_lang(v, allow_auto=True)

    @field_validator("target_language")
    @classmethod
    def check_lesson_tgt(cls, v: str) -> str:
        return _validate_lang(v)


class LessonUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=1500)
    source_text: str | None = Field(default=None, min_length=1, max_length=8000)
    translated_text: str | None = Field(default=None, max_length=12000)
    target_language: str | None = Field(default=None, max_length=16)
    status: Literal["draft", "in_review", "approved"] | None = None
    retranslate: bool = False

    @field_validator("target_language")
    @classmethod
    def check_upd_tgt(cls, v: str | None) -> str | None:
        return _validate_lang(v) if v is not None else None


class LessonOut(BaseModel):
    id: str
    classroom_id: str | None
    teacher_id: str
    title: str
    description: str
    source_language: str
    target_language: str
    source_text: str
    translated_text: str
    status: str
    latest_translation_id: str | None
    quality_badge: str | None = None
    quality_score: float | None = None
    flagged_count: int = 0
    created_at: datetime
    updated_at: datetime


# --- Evaluation ---
class EvaluationItemInput(BaseModel):
    source_text: str = Field(min_length=1, max_length=2000)
    reference_text: str = Field(min_length=1, max_length=2000)
    human_adequacy_rating: int | None = Field(default=None, ge=1, le=5)
    genuinely_inadequate: bool | None = None


class EvaluationDatasetCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=1000)
    source_language: str = Field(default="en", max_length=16)
    target_language: str = Field(default="te", max_length=16)
    items: list[EvaluationItemInput] = Field(min_length=1, max_length=200)

    @field_validator("source_language", "target_language")
    @classmethod
    def check_eval_langs(cls, v: str) -> str:
        return _validate_lang(v)


class EvaluationRunRequest(BaseModel):
    dataset_id: str
    provider: str | None = None


class AdequacyRatingUpdateRequest(BaseModel):
    item_index: int = Field(ge=0)
    human_adequacy_rating: int = Field(ge=1, le=5)
    genuinely_inadequate: bool | None = None
