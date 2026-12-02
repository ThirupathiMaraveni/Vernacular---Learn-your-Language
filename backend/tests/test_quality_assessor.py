"""Unit tests for multi-signal quality assessment, flagging, and unavailable state."""

from app.core.config import Settings
from app.services.quality_assessor import assess_sentence_quality, assess_translation_quality


def test_high_model_confidence_does_not_mask_script_or_numeric_errors():
    # Model claims 0.99 confidence, but translated output is in English instead of Telugu and dropped number 12
    res = assess_sentence_quality(
        sentence_index=0,
        source_sentence="Please open page 12.",
        translated_sentence="Please open page.",
        source_lang="en",
        target_lang="te",
        model_confidence=0.99,
    )
    assert res.target_script_valid is False
    assert res.numeric_match is False
    assert res.is_flagged is True
    assert res.status_badge == "RED"


def test_ambiguous_terms_trigger_yellow_review_flag():
    res = assess_sentence_quality(
        sentence_index=0,
        source_sentence="Observe the bark of the tree.",
        translated_sentence="చెట్టు బెరడును గమనించండి.",
        source_lang="en",
        target_lang="te",
        model_confidence=0.88,
    )
    assert "bark" in res.ambiguous_spans
    assert res.is_flagged is True
    assert res.status_badge in ("YELLOW", "RED")


def test_quality_assessment_unavailable_when_disabled_or_unverifiable():
    disabled_cfg = Settings(enable_quality_assessment=False)
    res = assess_translation_quality(
        sentence_pairs=[{"source": "Hello", "translated": "నమస్కారం", "model_confidence": 0.9}],
        source_lang="en",
        target_lang="te",
        detected_source_lang="en",
        language_detection_confidence=0.95,
        settings=disabled_cfg,
    )
    assert res.assessment_available is False
    assert res.overall_quality_score is None
    assert res.status_badge == "UNAVAILABLE"
    assert "unavailable" in res.status_summary.lower()

    # Numbers-only input has no alphabetic script to assess
    unverifiable = assess_translation_quality(
        sentence_pairs=[{"source": "12345", "translated": "12345", "model_confidence": 0.9}],
        source_lang="en",
        target_lang="te",
        detected_source_lang="unknown",
        language_detection_confidence=0.0,
    )
    assert unverifiable.assessment_available is False
    assert unverifiable.status_badge == "UNAVAILABLE"
