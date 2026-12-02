"""Application settings loaded from environment variables (never hardcoded secrets)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path


def _load_dotenv_if_present() -> None:
    """Lightweight .env loader so local development works without extra dependencies."""
    for candidate in (
        Path.cwd() / ".env",
        Path(__file__).resolve().parents[2] / ".env",
        Path(__file__).resolve().parents[3] / ".env",
    ):
        if candidate.is_file():
            for raw_line in candidate.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                os.environ.setdefault(key, value)


_load_dotenv_if_present()


@dataclass(frozen=True)
class Settings:
    app_name: str = os.getenv("APP_NAME", "Vernacular – Learn in Your Language")
    environment: str = os.getenv("ENVIRONMENT", "development")
    secret_key: str = os.getenv("SECRET_KEY", "dev-only-change-before-production-vernacular-secret")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720"))
    database_url: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(Path(__file__).resolve().parents[2] / 'vernacular.db').as_posix()}",
    )
    cors_origins: list[str] = field(
        default_factory=lambda: [
            origin.strip()
            for origin in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,https://vernacular-one.vercel.app",
            ).split(",")
            if origin.strip()
        ]
    )
    # Configurable AI translation providers: auto | openai | gemini | huggingface | libretranslate | demo
    translation_provider: str = os.getenv("TRANSLATION_PROVIDER", "auto").lower()
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    openai_model: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
    huggingface_model: str = os.getenv("HUGGINGFACE_MODEL", "")
    libretranslate_url: str = os.getenv("LIBRETRANSLATE_URL", "")
    libretranslate_api_key: str = os.getenv("LIBRETRANSLATE_API_KEY", "")

    # Configurable Speech providers: auto | openai | demo
    stt_provider: str = os.getenv("STT_PROVIDER", "auto").lower()
    tts_provider: str = os.getenv("TTS_PROVIDER", "auto").lower()

    # Quality assessment configuration
    quality_green_threshold: float = float(os.getenv("QUALITY_GREEN_THRESHOLD", "0.80"))
    quality_yellow_threshold: float = float(os.getenv("QUALITY_YELLOW_THRESHOLD", "0.55"))
    enable_quality_assessment: bool = os.getenv("ENABLE_QUALITY_ASSESSMENT", "true").lower() == "true"

    # Rate limiting (requests per window)
    rate_limit_requests: int = int(os.getenv("RATE_LIMIT_REQUESTS", "120"))
    rate_limit_window_seconds: int = int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60"))


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
