"""Language and script detection for English, Indian regional, and global languages."""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.core.languages import SUPPORTED_LANGUAGES

MARATHI_HINTS = {"आहे", "आहेत", "नाही", "मुलांनो", "तुमचे", "आमच्या", "पाणी", "शाळा", "आणि"}
HINDI_HINTS = {"है", "हैं", "नहीं", "बच्चों", "हमारा", "स्कूल", "और", "को", "में", "यह"}

URDU_CHARS = set("ٹڈڑںےہکگپچژھ")
URDU_HINTS = {"ہیں", "ہے", "نہیں", "اور", "کا", "کی", "کے", "میں", "طلبہ", "طلباء", "بخیر"}
ARABIC_HINTS = {"في", "من", "على", "إلى", "هذا", "هذه", "الطلاب", "صباح", "الخير", "والماء"}

LATIN_HINTS: dict[str, set[str]] = {
    "en": {"the", "and", "is", "are", "we", "will", "about", "today", "students", "water", "good", "morning", "learn"},
    "es": {"el", "la", "los", "las", "de", "que", "en", "y", "es", "por", "para", "con", "buenos", "días", "estudiantes", "sobre", "agua", "hoy"},
    "fr": {"le", "la", "les", "de", "des", "et", "est", "pour", "dans", "avec", "nous", "bonjour", "élèves", "eau", "aujourd'hui"},
    "de": {"der", "die", "das", "und", "ist", "wir", "ein", "eine", "für", "mit", "guten", "morgen", "kinder", "wasser", "heute"},
    "pt": {"o", "a", "os", "as", "de", "do", "da", "e", "em", "para", "com", "bom", "dia", "alunos", "água", "hoje", "sobre"},
    "it": {"il", "lo", "la", "i", "gli", "le", "di", "e", "che", "per", "con", "buongiorno", "studenti", "acqua", "oggi"},
}

SECONDARY_SAME_SCRIPT = {"mr", "es", "fr", "de", "pt", "it", "ur"}


@dataclass(frozen=True)
class LanguageDetectionResult:
    language_code: str
    confidence: float
    method: str
    script_distribution: dict[str, float]


def _char_matches_ranges(codepoint: int, ranges: tuple[tuple[int, int], ...]) -> bool:
    return any(start <= codepoint <= end for start, end in ranges)


def detect_language(text: str) -> LanguageDetectionResult:
    """Detect the dominant language from Unicode script coverage and lexical cues."""
    cleaned = text.strip()
    if not cleaned:
        return LanguageDetectionResult(
            language_code="unknown",
            confidence=0.0,
            method="empty-input",
            script_distribution={},
        )

    counts: dict[str, int] = {code: 0 for code in SUPPORTED_LANGUAGES}
    alpha_total = 0

    for ch in cleaned:
        if not ch.isalpha():
            continue
        alpha_total += 1
        cp = ord(ch)
        for code, spec in SUPPORTED_LANGUAGES.items():
            # Skip secondary same-script languages so shared scripts aren't double-counted
            if code in SECONDARY_SAME_SCRIPT:
                continue
            if _char_matches_ranges(cp, spec.unicode_ranges):
                counts[code] += 1
                break

    if alpha_total == 0:
        return LanguageDetectionResult(
            language_code="unknown",
            confidence=0.0,
            method="no-alphabetic-tokens",
            script_distribution={},
        )

    # Japanese mixes Kanji (counted under zh) with Hiragana/Katakana (counted under ja)
    if counts.get("ja", 0) > 0:
        counts["ja"] += counts.pop("zh", 0)

    distribution = {
        code: round(count / alpha_total, 4) for code, count in counts.items() if count > 0
    }
    if not distribution:
        return LanguageDetectionResult(
            language_code="unknown",
            confidence=0.0,
            method="unsupported-script",
            script_distribution={},
        )

    top_code, top_ratio = max(distribution.items(), key=lambda item: item[1])

    # Disambiguate Devanagari between Hindi (hi) and Marathi (mr)
    if top_code == "hi":
        tokens = set(re.findall(r"[\u0900-\u097F]+", cleaned))
        mr_hits = len(tokens & MARATHI_HINTS)
        hi_hits = len(tokens & HINDI_HINTS)
        if mr_hits > hi_hits:
            top_code = "mr"
            distribution["mr"] = distribution.pop("hi")
            confidence = round(min(0.98, top_ratio * (0.78 + 0.05 * mr_hits)), 4)
        elif hi_hits > 0:
            confidence = round(min(0.99, top_ratio * (0.85 + 0.03 * hi_hits)), 4)
        else:
            # Devanagari without disambiguating function words has moderate confidence
            confidence = round(top_ratio * 0.72, 4)
        return LanguageDetectionResult(
            language_code=top_code,
            confidence=confidence,
            method="unicode-script+devanagari-lexical",
            script_distribution=distribution,
        )

    # Disambiguate Arabic script between Arabic (ar) and Urdu (ur)
    if top_code == "ar":
        tokens = set(re.findall(r"[\u0600-\u08FF]+", cleaned))
        ur_score = len(tokens & URDU_HINTS) + (2 if any(ch in URDU_CHARS for ch in cleaned) else 0)
        ar_score = len(tokens & ARABIC_HINTS)
        if ur_score > ar_score:
            top_code = "ur"
            distribution["ur"] = distribution.pop("ar")
            confidence = round(min(0.98, top_ratio * (0.80 + 0.04 * ur_score)), 4)
        elif ar_score > 0:
            confidence = round(min(0.99, top_ratio * (0.85 + 0.03 * ar_score)), 4)
        else:
            confidence = round(top_ratio * 0.78, 4)
        return LanguageDetectionResult(
            language_code=top_code,
            confidence=confidence,
            method="unicode-script+arabic-lexical",
            script_distribution=distribution,
        )

    # Disambiguate Latin-script languages (en, es, fr, de, pt, it)
    if top_code == "en":
        word_tokens = set(re.findall(r"[a-zA-ZÀ-ÿ]+", cleaned.lower()))
        scores = {lang: len(word_tokens & hints) for lang, hints in LATIN_HINTS.items()}
        if any(ch in cleaned.lower() for ch in ("ñ", "¿", "¡")):
            scores["es"] += 2
        if "ß" in cleaned:
            scores["de"] += 2
        if any(ch in cleaned.lower() for ch in ("ã", "õ")):
            scores["pt"] += 2
        if any(ch in cleaned.lower() for ch in ("œ", "à", "ê", "è")):
            scores["fr"] += 1

        best_latin, best_score = max(scores.items(), key=lambda item: item[1])
        if best_score > scores["en"] and best_latin != "en":
            top_code = best_latin
            distribution[best_latin] = distribution.pop("en")
            confidence = round(min(0.97, top_ratio * (0.78 + 0.04 * best_score)), 4)
            return LanguageDetectionResult(
                language_code=top_code,
                confidence=confidence,
                method="unicode-script+latin-lexical",
                script_distribution=distribution,
            )

    return LanguageDetectionResult(
        language_code=top_code,
        confidence=round(min(0.99, top_ratio), 4),
        method="unicode-script",
        script_distribution=distribution,
    )
