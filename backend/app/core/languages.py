"""Extensible language registry for Vernacular.

Adding a new language only requires appending an entry to SUPPORTED_LANGUAGES
with its ISO code, native name, Unicode script ranges, and speech BCP-47 tag.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class LanguageSpec:
    code: str
    name: str
    native_name: str
    speech_locale: str
    script_name: str
    unicode_ranges: tuple[tuple[int, int], ...]
    sample_greeting: str


SUPPORTED_LANGUAGES: dict[str, LanguageSpec] = {
    "en": LanguageSpec(
        code="en",
        name="English",
        native_name="English",
        speech_locale="en-IN",
        script_name="Latin",
        unicode_ranges=((0x0041, 0x005A), (0x0061, 0x007A), (0x00C0, 0x024F)),
        sample_greeting="Good morning, students!",
    ),
    "es": LanguageSpec(
        code="es",
        name="Spanish",
        native_name="Español",
        speech_locale="es-ES",
        script_name="Latin",
        unicode_ranges=((0x0041, 0x005A), (0x0061, 0x007A), (0x00C0, 0x024F)),
        sample_greeting="¡Buenos días, estudiantes!",
    ),
    "fr": LanguageSpec(
        code="fr",
        name="French",
        native_name="Français",
        speech_locale="fr-FR",
        script_name="Latin",
        unicode_ranges=((0x0041, 0x005A), (0x0061, 0x007A), (0x00C0, 0x024F)),
        sample_greeting="Bonjour, les élèves !",
    ),
    "de": LanguageSpec(
        code="de",
        name="German",
        native_name="Deutsch",
        speech_locale="de-DE",
        script_name="Latin",
        unicode_ranges=((0x0041, 0x005A), (0x0061, 0x007A), (0x00C0, 0x024F)),
        sample_greeting="Guten Morgen, Kinder!",
    ),
    "pt": LanguageSpec(
        code="pt",
        name="Portuguese",
        native_name="Português",
        speech_locale="pt-BR",
        script_name="Latin",
        unicode_ranges=((0x0041, 0x005A), (0x0061, 0x007A), (0x00C0, 0x024F)),
        sample_greeting="Bom dia, alunos!",
    ),
    "it": LanguageSpec(
        code="it",
        name="Italian",
        native_name="Italiano",
        speech_locale="it-IT",
        script_name="Latin",
        unicode_ranges=((0x0041, 0x005A), (0x0061, 0x007A), (0x00C0, 0x024F)),
        sample_greeting="Buongiorno, studenti!",
    ),
    "te": LanguageSpec(
        code="te",
        name="Telugu",
        native_name="తెలుగు",
        speech_locale="te-IN",
        script_name="Telugu",
        unicode_ranges=((0x0C00, 0x0C7F),),
        sample_greeting="శుభోదయం పిల్లలూ!",
    ),
    "hi": LanguageSpec(
        code="hi",
        name="Hindi",
        native_name="हिन्दी",
        speech_locale="hi-IN",
        script_name="Devanagari",
        unicode_ranges=((0x0900, 0x097F),),
        sample_greeting="सुप्रभात बच्चों!",
    ),
    "pa": LanguageSpec(
        code="pa",
        name="Punjabi",
        native_name="ਪੰਜਾਬੀ",
        speech_locale="pa-IN",
        script_name="Gurmukhi",
        unicode_ranges=((0x0A00, 0x0A7F),),
        sample_greeting="ਸ਼ੁਭ ਸਵੇਰ ਬੱਚਿਓ!",
    ),
    "ta": LanguageSpec(
        code="ta",
        name="Tamil",
        native_name="தமிழ்",
        speech_locale="ta-IN",
        script_name="Tamil",
        unicode_ranges=((0x0B80, 0x0BFF),),
        sample_greeting="காலை வணக்கம் மாணவர்களே!",
    ),
    "kn": LanguageSpec(
        code="kn",
        name="Kannada",
        native_name="ಕನ್ನಡ",
        speech_locale="kn-IN",
        script_name="Kannada",
        unicode_ranges=((0x0C80, 0x0CFF),),
        sample_greeting="ಶುಭೋದಯ ಮಕ್ಕಳೇ!",
    ),
    "ml": LanguageSpec(
        code="ml",
        name="Malayalam",
        native_name="മലയാളം",
        speech_locale="ml-IN",
        script_name="Malayalam",
        unicode_ranges=((0x0D00, 0x0D7F),),
        sample_greeting="സുപ്രഭാതം കുട്ടികളേ!",
    ),
    "bn": LanguageSpec(
        code="bn",
        name="Bengali",
        native_name="বাংলা",
        speech_locale="bn-IN",
        script_name="Bengali",
        unicode_ranges=((0x0980, 0x09FF),),
        sample_greeting="সুপ্রভাত ছাত্রছাত্রীরা!",
    ),
    "mr": LanguageSpec(
        code="mr",
        name="Marathi",
        native_name="मराठी",
        speech_locale="mr-IN",
        script_name="Devanagari",
        unicode_ranges=((0x0900, 0x097F),),
        sample_greeting="सुप्रभात मुलांनो!",
    ),
    "gu": LanguageSpec(
        code="gu",
        name="Gujarati",
        native_name="ગુજરાતી",
        speech_locale="gu-IN",
        script_name="Gujarati",
        unicode_ranges=((0x0A80, 0x0AFF),),
        sample_greeting="શુભ સવાર, વિદ્યાર્થીઓ!",
    ),
    "ur": LanguageSpec(
        code="ur",
        name="Urdu",
        native_name="اردو",
        speech_locale="ur-PK",
        script_name="Arabic",
        unicode_ranges=((0x0600, 0x06FF), (0x0750, 0x077F), (0x08A0, 0x08FF)),
        sample_greeting="صبح بخیر، طلبہ!",
    ),
    "ar": LanguageSpec(
        code="ar",
        name="Arabic",
        native_name="العربية",
        speech_locale="ar-SA",
        script_name="Arabic",
        unicode_ranges=((0x0600, 0x06FF), (0x0750, 0x077F), (0x08A0, 0x08FF)),
        sample_greeting="صباح الخير يا طلاب!",
    ),
    "zh": LanguageSpec(
        code="zh",
        name="Chinese",
        native_name="中文",
        speech_locale="zh-CN",
        script_name="Han",
        unicode_ranges=((0x4E00, 0x9FFF), (0x3400, 0x4DBF)),
        sample_greeting="同学们，早上好！",
    ),
    "ja": LanguageSpec(
        code="ja",
        name="Japanese",
        native_name="日本語",
        speech_locale="ja-JP",
        script_name="Japanese",
        unicode_ranges=((0x3040, 0x309F), (0x30A0, 0x30FF), (0x4E00, 0x9FFF)),
        sample_greeting="みなさん、おはようございます！",
    ),
    "ko": LanguageSpec(
        code="ko",
        name="Korean",
        native_name="한국어",
        speech_locale="ko-KR",
        script_name="Hangul",
        unicode_ranges=((0xAC00, 0xD7AF), (0x1100, 0x11FF), (0x3130, 0x318F)),
        sample_greeting="안녕하세요, 학생 여러분!",
    ),
    "ru": LanguageSpec(
        code="ru",
        name="Russian",
        native_name="Русский",
        speech_locale="ru-RU",
        script_name="Cyrillic",
        unicode_ranges=((0x0400, 0x04FF),),
        sample_greeting="Доброе утро, ученики!",
    ),
}


def get_language_spec(code: str) -> LanguageSpec | None:
    return SUPPORTED_LANGUAGES.get(code.strip().lower())


def list_supported_languages() -> list[dict[str, str]]:
    return [
        {
            "code": spec.code,
            "name": spec.name,
            "native_name": spec.native_name,
            "speech_locale": spec.speech_locale,
            "script_name": spec.script_name,
            "sample_greeting": spec.sample_greeting,
        }
        for spec in SUPPORTED_LANGUAGES.values()
    ]
