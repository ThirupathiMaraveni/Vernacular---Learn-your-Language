"""Step 3 & Step 5 of the pipeline: normalization, abbreviation expansion, and sentence splitting."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

CLASSROOM_ABBREVIATIONS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\be\.g\.", re.IGNORECASE), "for example"),
    (re.compile(r"\bi\.e\.", re.IGNORECASE), "that is"),
    (re.compile(r"\bFig\.\s*", re.IGNORECASE), "Figure "),
    (re.compile(r"\bCh\.\s*", re.IGNORECASE), "Chapter "),
    (re.compile(r"\bQ\.\s*", re.IGNORECASE), "Question "),
    (re.compile(r"\bAns\.\s*", re.IGNORECASE), "Answer "),
    (re.compile(r"\bNo\.\s*", re.IGNORECASE), "Number "),
)

# Words that often have multiple classroom meanings or idioms in primary-school texts
AMBIGUOUS_PEDAGOGICAL_TERMS: dict[str, str] = {
    "bark": "Can mean tree outer covering (botany) or a dog's sound.",
    "bank": "Can mean riverbank (geography) or financial bank.",
    "cell": "Can mean biological cell (science) or battery cell (physics).",
    "light": "Can mean illumination (physics) or low weight.",
    "plant": "Can mean living flora (biology) or factory/power plant.",
    "spring": "Can mean season, water source, or coiled metal.",
    "force": "Can mean physical push/pull (science) or compulsion.",
    "matter": "Can mean physical substance (chemistry) or an issue.",
    "volume": "Can mean 3D capacity (math) or sound loudness.",
    "table": "Can mean furniture or data/multiplication table.",
    "degree": "Can mean temperature unit, angle unit, or academic level.",
    "root": "Can mean plant root, square root, or word root.",
    "scale": "Can mean weighing scale, map ratio, or fish scales.",
    "piece of cake": "Idiomatic expression meaning 'very easy' — avoid literal translation.",
    "break a leg": "Idiomatic expression meaning 'good luck' — avoid literal translation.",
    "under the weather": "Idiomatic expression meaning 'feeling unwell' — avoid literal translation.",
}


@dataclass(frozen=True)
class PreprocessResult:
    original_text: str
    normalized_text: str
    sentences: list[str]
    ambiguous_terms_found: list[dict[str, str]]
    expanded_abbreviations: list[str]


def normalize_text(text: str, expand_abbreviations: bool = True) -> tuple[str, list[str]]:
    """Unicode-normalize text, tidy whitespace, and optionally expand classroom shorthand."""
    normalized = unicodedata.normalize("NFC", text)
    normalized = (
        normalized.replace("\u2018", "'")
        .replace("\u2019", "'")
        .replace("\u201c", '"')
        .replace("\u201d", '"')
        .replace("\u2013", "-")
        .replace("\u2014", "-")
    )
    normalized = re.sub(r"[ \t]+", " ", normalized)
    normalized = re.sub(r"\n{3,}", "\n\n", normalized).strip()

    expansions: list[str] = []
    if expand_abbreviations:
        for pattern, replacement in CLASSROOM_ABBREVIATIONS:
            if pattern.search(normalized):
                expansions.append(replacement.strip())
                normalized = pattern.sub(replacement, normalized)
        normalized = re.sub(r"[ \t]+", " ", normalized).strip()
    return normalized, expansions


def split_sentences(text: str) -> list[str]:
    """Split text into sentences across Latin punctuation and Indic danda (। / ॥)."""
    cleaned = text.strip()
    if not cleaned:
        return []
    # Protect decimal numbers like 3.14 from splitting
    protected = re.sub(r"(?<=\d)\.(?=\d)", "<DECIMAL_DOT>", cleaned)
    parts = re.split(r"(?<=[.!?।॥])\s+|\n+", protected)
    sentences = [p.replace("<DECIMAL_DOT>", ".").strip() for p in parts if p.strip()]
    return sentences if sentences else [cleaned]


def detect_ambiguous_terms(text: str) -> list[dict[str, str]]:
    """Identify polysemous school words and idioms that frequently cause MT errors."""
    lowered = text.lower()
    findings: list[dict[str, str]] = []
    for term, explanation in AMBIGUOUS_PEDAGOGICAL_TERMS.items():
        if re.search(rf"\b{re.escape(term)}\b", lowered):
            findings.append({"term": term, "explanation": explanation})
    return findings


def preprocess_content(text: str, expand_abbreviations: bool = True) -> PreprocessResult:
    """Run full preprocessing for Stage 3 & Stage 5."""
    normalized, expansions = normalize_text(text, expand_abbreviations=expand_abbreviations)
    sentences = split_sentences(normalized)
    ambiguous = detect_ambiguous_terms(normalized)
    return PreprocessResult(
        original_text=text,
        normalized_text=normalized,
        sentences=sentences,
        ambiguous_terms_found=ambiguous,
        expanded_abbreviations=expansions,
    )
