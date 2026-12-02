"""Stage 6 & 7: Multi-signal translation quality assessment and uncertainty flagging.

Critical design principles:
1. Never treat model confidence as proof of correctness.
2. Combine independent signals: script fidelity, numeric preservation, length ratio,
   language detection alignment, untranslated token leakage, and ambiguity cues.
3. If quality cannot be reliably assessed, explicitly report
   assessment_available=False and status_badge='UNAVAILABLE' ("Quality assessment unavailable").
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.core.config import Settings, get_settings
from app.core.languages import get_language_spec
from app.services.preprocessor import detect_ambiguous_terms


@dataclass(frozen=True)
class SentenceQualityResult:
    sentence_index: int
    source_sentence: str
    translated_sentence: str
    target_script_valid: bool
    length_ratio: float
    numeric_match: bool
    confidence_score: float | None
    quality_score: float | None
    status_badge: str  # GREEN | YELLOW | RED | UNAVAILABLE
    is_flagged: bool
    uncertainty_reason: str
    flag_type: str | None
    ambiguous_spans: list[str]


@dataclass(frozen=True)
class OverallQualityResult:
    assessment_available: bool
    unavailable_reason: str | None
    overall_quality_score: float | None
    model_confidence_score: float | None
    consistency_score: float | None
    language_detection_score: float | None
    status_badge: str  # GREEN | YELLOW | RED | UNAVAILABLE
    status_summary: str
    flagged_sentence_count: int
    total_sentence_count: int
    ambiguous_expressions: list[dict[str, str]]
    signals: dict[str, float | int | bool | str | None]
    sentence_results: list[SentenceQualityResult]


def _extract_numbers(text: str) -> list[str]:
    # Normalize ASCII digits; keep numeric sequences
    return re.findall(r"\d+(?:\.\d+)?", text)


def _target_script_ratio(text: str, target_lang: str) -> tuple[bool, float]:
    spec = get_language_spec(target_lang)
    if not spec:
        return False, 0.0
    alpha_chars = [ch for ch in text if ch.isalpha()]
    if not alpha_chars:
        return False, 0.0
    matching = sum(
        1 for ch in alpha_chars if any(start <= ord(ch) <= end for start, end in spec.unicode_ranges)
    )
    ratio = matching / len(alpha_chars)
    return ratio >= 0.70, round(ratio, 4)


def assess_sentence_quality(
    sentence_index: int,
    source_sentence: str,
    translated_sentence: str,
    source_lang: str,
    target_lang: str,
    model_confidence: float | None,
    untranslated_tokens: list[str] | None = None,
    settings: Settings | None = None,
) -> SentenceQualityResult:
    cfg = settings or get_settings()
    src = source_sentence.strip()
    tgt = translated_sentence.strip()
    untranslated = list(untranslated_tokens or [])

    if not cfg.enable_quality_assessment:
        return SentenceQualityResult(
            sentence_index=sentence_index,
            source_sentence=src,
            translated_sentence=tgt,
            target_script_valid=False,
            length_ratio=0.0,
            numeric_match=True,
            confidence_score=model_confidence,
            quality_score=None,
            status_badge="UNAVAILABLE",
            is_flagged=False,
            uncertainty_reason="Quality assessment unavailable (disabled in configuration).",
            flag_type=None,
            ambiguous_spans=[],
        )

    tgt_spec = get_language_spec(target_lang)
    src_alpha = sum(1 for c in src if c.isalpha())
    tgt_alpha = sum(1 for c in tgt if c.isalpha())

    if not tgt or tgt_spec is None or src_alpha == 0 or tgt_alpha == 0:
        return SentenceQualityResult(
            sentence_index=sentence_index,
            source_sentence=src,
            translated_sentence=tgt,
            target_script_valid=False,
            length_ratio=0.0,
            numeric_match=True,
            confidence_score=model_confidence,
            quality_score=None,
            status_badge="UNAVAILABLE",
            is_flagged=True,
            uncertainty_reason="Quality assessment unavailable: insufficient alphabetic content or unsupported language script.",
            flag_type="assessment_unavailable",
            ambiguous_spans=[],
        )

    script_valid, script_ratio = _target_script_ratio(tgt, target_lang)

    # Length ratio score (compact CJK scripts can be 0.15x–2.4x; other scripts roughly 0.45x–2.4x)
    min_good_ratio = 0.15 if target_lang in ("zh", "ja", "ko") else 0.45
    min_ok_ratio = 0.10 if target_lang in ("zh", "ja", "ko") else 0.25
    raw_len_ratio = round(len(tgt) / max(1, len(src)), 4)
    if min_good_ratio <= raw_len_ratio <= 2.4:
        length_score = 1.0
    elif min_ok_ratio <= raw_len_ratio <= 3.2:
        length_score = 0.65
    else:
        length_score = 0.25

    # Numeric preservation check
    src_nums = _extract_numbers(src)
    tgt_nums = _extract_numbers(tgt)
    numeric_match = all(num in tgt_nums for num in src_nums) if src_nums else True
    numeric_score = 1.0 if numeric_match else 0.20

    # Untranslated leakage check (when source != target)
    leakage_penalty = 0.0
    if source_lang != target_lang and untranslated:
        src_words = max(1, len(re.findall(r"\w+", src)))
        leak_ratio = min(1.0, len(untranslated) / src_words)
        leakage_penalty = 0.45 * leak_ratio

    # Ambiguous classroom term detection
    ambiguous_hits = detect_ambiguous_terms(src)
    ambiguous_spans = [item["term"] for item in ambiguous_hits]
    ambiguity_penalty = min(0.18, 0.09 * len(ambiguous_spans))

    # Identical pass-through check when source != target
    passthrough_error = source_lang != target_lang and src.lower() == tgt.lower()

    # Combine independent signals; model confidence has only 20% weight so high model confidence cannot mask real errors
    conf_component = model_confidence if model_confidence is not None else 0.70
    composite = (
        0.34 * script_ratio
        + 0.22 * length_score
        + 0.16 * numeric_score
        + 0.08 * (1.0 if not passthrough_error else 0.0)
        + 0.20 * conf_component
    ) - leakage_penalty - ambiguity_penalty
    quality_score = round(max(0.0, min(0.99, composite)), 4)

    reasons: list[str] = []
    flag_type: str | None = None

    if passthrough_error:
        reasons.append("Output matches source text without translation.")
        flag_type = "untranslated_passthrough"
        quality_score = min(quality_score, 0.25)
    if not script_valid:
        reasons.append(f"Expected {tgt_spec.script_name} script coverage is low ({int(script_ratio * 100)}%).")
        flag_type = flag_type or "script_mismatch"
    if not numeric_match:
        reasons.append("Numbers in the original lesson sentence were altered or omitted.")
        flag_type = flag_type or "numeric_mismatch"
    if untranslated and source_lang != target_lang:
        reasons.append(f"Untranslated terms detected: {', '.join(untranslated[:5])}.")
        flag_type = flag_type or "untranslated_tokens"
    if length_score < 0.65:
        reasons.append(f"Unusual length ratio ({raw_len_ratio:.2f}x) suggests truncation or extra text.")
        flag_type = flag_type or "length_anomaly"
    if ambiguous_spans:
        reasons.append(f"Potentially ambiguous term(s): {', '.join(ambiguous_spans)}.")
        flag_type = flag_type or "ambiguous_terminology"

    if quality_score < cfg.quality_yellow_threshold or passthrough_error or not numeric_match or not script_valid:
        status_badge = "RED"
        is_flagged = True
    elif quality_score < cfg.quality_green_threshold or ambiguous_spans or untranslated:
        status_badge = "YELLOW"
        is_flagged = True
    else:
        status_badge = "GREEN"
        is_flagged = False

    return SentenceQualityResult(
        sentence_index=sentence_index,
        source_sentence=src,
        translated_sentence=tgt,
        target_script_valid=script_valid,
        length_ratio=raw_len_ratio,
        numeric_match=numeric_match,
        confidence_score=round(model_confidence, 4) if model_confidence is not None else None,
        quality_score=quality_score,
        status_badge=status_badge,
        is_flagged=is_flagged,
        uncertainty_reason=" ".join(reasons) if reasons else "Passed script, numeric, length, and consistency checks.",
        flag_type=flag_type,
        ambiguous_spans=ambiguous_spans,
    )


def assess_translation_quality(
    sentence_pairs: list[dict],
    source_lang: str,
    target_lang: str,
    detected_source_lang: str,
    language_detection_confidence: float,
    settings: Settings | None = None,
) -> OverallQualityResult:
    """Aggregate sentence-level signals into an overall quality assessment."""
    cfg = settings or get_settings()

    if not cfg.enable_quality_assessment:
        return OverallQualityResult(
            assessment_available=False,
            unavailable_reason="Quality assessment unavailable: disabled in system configuration.",
            overall_quality_score=None,
            model_confidence_score=None,
            consistency_score=None,
            language_detection_score=language_detection_confidence,
            status_badge="UNAVAILABLE",
            status_summary="Quality assessment unavailable",
            flagged_sentence_count=0,
            total_sentence_count=len(sentence_pairs),
            ambiguous_expressions=[],
            signals={"assessment_enabled": False},
            sentence_results=[],
        )

    sentence_results: list[SentenceQualityResult] = []
    all_ambiguous: list[dict[str, str]] = []
    seen_terms: set[str] = set()

    for idx, item in enumerate(sentence_pairs):
        res = assess_sentence_quality(
            sentence_index=idx,
            source_sentence=item["source"],
            translated_sentence=item["translated"],
            source_lang=source_lang,
            target_lang=target_lang,
            model_confidence=item.get("model_confidence"),
            untranslated_tokens=item.get("untranslated_tokens", []),
            settings=cfg,
        )
        sentence_results.append(res)
        for amb in detect_ambiguous_terms(item["source"]):
            if amb["term"] not in seen_terms:
                seen_terms.add(amb["term"])
                all_ambiguous.append(amb)

    assessed_scores = [r.quality_score for r in sentence_results if r.quality_score is not None]
    if not assessed_scores:
        return OverallQualityResult(
            assessment_available=False,
            unavailable_reason="Quality assessment unavailable: text lacks verifiable script or alphabetic tokens.",
            overall_quality_score=None,
            model_confidence_score=None,
            consistency_score=None,
            language_detection_score=language_detection_confidence,
            status_badge="UNAVAILABLE",
            status_summary="Quality assessment unavailable",
            flagged_sentence_count=sum(1 for r in sentence_results if r.is_flagged),
            total_sentence_count=len(sentence_results),
            ambiguous_expressions=all_ambiguous,
            signals={"assessed_sentences": 0, "total_sentences": len(sentence_results)},
            sentence_results=sentence_results,
        )

    avg_quality = sum(assessed_scores) / len(assessed_scores)
    conf_scores = [r.confidence_score for r in sentence_results if r.confidence_score is not None]
    avg_model_conf = round(sum(conf_scores) / len(conf_scores), 4) if conf_scores else None

    # Language detection alignment check: penalize if detected source strongly contradicts selected source
    lang_alignment = 1.0
    if detected_source_lang not in ("unknown", source_lang) and language_detection_confidence >= 0.70:
        lang_alignment = 0.78

    script_pass_rate = sum(1 for r in sentence_results if r.target_script_valid) / len(sentence_results)
    numeric_pass_rate = sum(1 for r in sentence_results if r.numeric_match) / len(sentence_results)
    consistency_score = round((0.6 * script_pass_rate + 0.4 * numeric_pass_rate) * lang_alignment, 4)

    overall_score = round(max(0.0, min(0.99, avg_quality * (0.90 + 0.10 * lang_alignment))), 4)
    flagged_count = sum(1 for r in sentence_results if r.is_flagged)
    has_red = any(r.status_badge == "RED" for r in sentence_results)

    if overall_score < cfg.quality_yellow_threshold or has_red:
        badge = "RED"
        summary = "Low confidence – human verification required."
    elif overall_score < cfg.quality_green_threshold or flagged_count > 0:
        badge = "YELLOW"
        summary = "Moderate confidence – review recommended."
    else:
        badge = "GREEN"
        summary = "High confidence – translation can be used."

    return OverallQualityResult(
        assessment_available=True,
        unavailable_reason=None,
        overall_quality_score=overall_score,
        model_confidence_score=avg_model_conf,
        consistency_score=consistency_score,
        language_detection_score=round(language_detection_confidence, 4),
        status_badge=badge,
        status_summary=summary,
        flagged_sentence_count=flagged_count,
        total_sentence_count=len(sentence_results),
        ambiguous_expressions=all_ambiguous,
        signals={
            "script_pass_rate": round(script_pass_rate, 4),
            "numeric_pass_rate": round(numeric_pass_rate, 4),
            "lang_alignment": round(lang_alignment, 4),
            "detected_source_lang": detected_source_lang,
            "requested_source_lang": source_lang,
            "target_lang": target_lang,
            "ambiguous_term_count": len(all_ambiguous),
        },
        sentence_results=sentence_results,
    )
