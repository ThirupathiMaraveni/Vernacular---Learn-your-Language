"""Unit tests for language detection, preprocessing, and modular 10-step translation pipeline."""

from app.services.language_detect import detect_language
from app.services.pipeline import run_translation_pipeline
from app.services.preprocessor import preprocess_content


def test_detect_language_english_and_indic_scripts():
    assert detect_language("Today we will learn about the water cycle.").language_code == "en"
    assert detect_language("ఈరోజు మనం నీటి చక్రం గురించి నేర్చుకుంటాము.").language_code == "te"
    assert detect_language("आज हम जल चक्र के बारे में सीखेंगे।").language_code == "hi"
    assert detect_language("আজ আমরা জলচক্র সম্পর্কে শিখব।").language_code == "bn"
    assert detect_language("आज आपण जलचक्राबद्दल शिकणार आहोत। मुलांनो पाणी जपा.").language_code == "mr"
    assert detect_language("12345 !!!").language_code == "unknown"


def test_preprocessor_normalization_and_sentence_splitting():
    raw = "Fig. 1 shows water.   3.14 liters fell!  Good morning, students!"
    res = preprocess_content(raw, expand_abbreviations=True)
    assert "Figure 1" in res.normalized_text
    assert len(res.sentences) == 3
    assert "3.14 liters fell!" in res.sentences[1]


def test_pipeline_translates_curated_educational_content_in_demo_mode():
    res = run_translation_pipeline(
        text="Good morning, students! Today we will learn about the water cycle.",
        target_language="te",
        source_language="auto",
        preferred_provider="demo",
    )
    assert res.detected_source_language == "en"
    assert res.provider_mode == "demo"
    assert "శుభోదయం" in res.translated_text
    assert res.quality.assessment_available is True
    assert res.quality.status_badge == "GREEN"
    assert res.quality.flagged_sentence_count == 0


def test_public_mt_provider_translates_arbitrary_words_and_joins_chunks(monkeypatch):
    from app.core.config import Settings
    from app.services import translator

    class FakeResponse:
        def __init__(self, payload):
            self._payload = payload

        def raise_for_status(self):
            return None

        def json(self):
            return self._payload

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url, params=None):
            assert "translate.googleapis.com" in url
            return FakeResponse([[[f"సీతాకోకచిలుక", "butterfly"], [" ", " "], ["సుందరమైనది", "is beautiful"]]])

    monkeypatch.setattr(translator.httpx, "Client", FakeClient)

    cfg = Settings(translation_provider="auto", openai_api_key="", gemini_api_key="", libretranslate_url="")
    provider = translator.resolve_translation_provider(settings=cfg)
    assert isinstance(provider, translator.PublicMTTranslationProvider)

    out = provider.translate("butterfly is beautiful", source_lang="en", target_lang="te")
    assert out.provider_mode == "live"
    assert out.provider_name == "google-translate"
    assert out.translated_text == "సీతాకోకచిలుక సుందరమైనది"


def test_detect_language_extended_global_and_indic_languages():
    assert detect_language("¡Buenos días, estudiantes! Hoy aprenderemos sobre el agua.").language_code == "es"
    assert detect_language("Bonjour, les élèves ! Aujourd'hui nous étudions l'eau.").language_code == "fr"
    assert detect_language("Guten Morgen, Kinder! Heute lernen wir über Wasser.").language_code == "de"
    assert detect_language("صباح الخير يا طلاب! اليوم سنتعلم عن الماء.").language_code == "ar"
    assert detect_language("صبح بخیر طلباء! آج ہم پانی کے بارے میں سیکھیں گے۔").language_code == "ur"
    assert detect_language("同学们，早上好！").language_code == "zh"
    assert detect_language("学生の皆さん、おはようございます！").language_code == "ja"
    assert detect_language("안녕하세요, 학생 여러분!").language_code == "ko"
    assert detect_language("Доброе утро, ученики!").language_code == "ru"
    assert detect_language("શુભ સવાર, વિદ્યાર્થીઓ!").language_code == "gu"


def test_quality_assessor_accepts_spanish_and_japanese_outputs():
    from app.services.quality_assessor import assess_sentence_quality

    es_res = assess_sentence_quality(
        sentence_index=0,
        source_sentence="Good morning, students!",
        translated_sentence="¡Buenos días, estudiantes!",
        source_lang="en",
        target_lang="es",
        model_confidence=0.84,
    )
    assert es_res.target_script_valid is True
    assert es_res.status_badge == "GREEN"

    ja_res = assess_sentence_quality(
        sentence_index=0,
        source_sentence="Good morning, students!",
        translated_sentence="おはようございます！",
        source_lang="en",
        target_lang="ja",
        model_confidence=0.84,
    )
    assert ja_res.target_script_valid is True
    assert ja_res.status_badge == "GREEN"


def test_public_mt_provider_falls_back_to_clients5_and_validates_mymemory(monkeypatch):
    from app.services import translator

    class FakeResponse:
        def __init__(self, payload, status_code=200):
            self._payload = payload
            self.status_code = status_code

        def raise_for_status(self):
            if self.status_code >= 400:
                raise RuntimeError(f"HTTP {self.status_code}")

        def json(self):
            return self._payload

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url, params=None):
            if "translate.googleapis.com" in url:
                return FakeResponse({}, status_code=429)
            if "clients5.google.com" in url:
                return FakeResponse([["mariposa", "en"]])
            raise AssertionError(f"Unexpected URL: {url}")

    monkeypatch.setattr(translator.httpx, "Client", FakeClient)
    provider = translator.PublicMTTranslationProvider()
    out = provider.translate("butterfly", source_lang="auto", target_lang="es")
    assert out.provider_mode == "live"
    assert out.provider_name == "google-translate"
    assert out.translated_text == "mariposa"


def test_rate_limit_extract_client_ip_prefers_forwarded_headers():
    from app.core.rate_limit import _extract_client_ip

    scope = {
        "headers": [(b"x-forwarded-for", b"203.0.113.42, 10.0.0.1")],
        "client": ("127.0.0.1", 50000),
    }
    assert _extract_client_ip(scope) == "203.0.113.42"
    assert _extract_client_ip({"headers": [], "client": ("198.51.100.7", 1234)}) == "198.51.100.7"
