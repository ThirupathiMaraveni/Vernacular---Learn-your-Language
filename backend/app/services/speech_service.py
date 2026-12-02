"""Speech-to-text and Text-to-speech service adapters.

Supports OpenAI Whisper STT when OPENAI_API_KEY is set.
When no external STT API key is configured, returns a clear status instructing the client
to use the browser's native Web Speech API rather than fabricating fake transcripts.
"""

from __future__ import annotations

from dataclasses import dataclass

import httpx

from app.core.config import get_settings
from app.core.languages import get_language_spec


@dataclass(frozen=True)
class TranscriptionResult:
    transcript: str
    detected_language: str
    provider_name: str
    provider_mode: str


def transcribe_audio_bytes(
    audio_bytes: bytes,
    filename: str,
    content_type: str,
    language_hint: str = "en",
) -> TranscriptionResult:
    """Transcribe uploaded audio using OpenAI Whisper when configured."""
    settings = get_settings()
    if not settings.openai_api_key:
        raise RuntimeError(
            "Server-side STT requires OPENAI_API_KEY. Use the live browser microphone Web Speech recognition or configure OPENAI_API_KEY in .env."
        )

    files = {"file": (filename or "classroom.webm", audio_bytes, content_type or "audio/webm")}
    data = {"model": "whisper-1"}
    if language_hint and language_hint != "auto":
        data["language"] = language_hint

    headers = {"Authorization": f"Bearer {settings.openai_api_key}"}
    with httpx.Client(timeout=45.0) as client:
        resp = client.post("https://api.openai.com/v1/audio/transcriptions", headers=headers, data=data, files=files)
        resp.raise_for_status()
        payload = resp.json()

    return TranscriptionResult(
        transcript=payload.get("text", "").strip(),
        detected_language=language_hint if language_hint != "auto" else "en",
        provider_name="openai:whisper-1",
        provider_mode="live",
    )


def get_speech_capabilities() -> dict:
    """Report real STT/TTS capabilities honestly to the frontend."""
    settings = get_settings()
    has_openai = bool(settings.openai_api_key)
    return {
        "server_stt_available": has_openai,
        "server_stt_provider": "openai:whisper-1" if has_openai else None,
        "browser_stt_recommended": True,
        "browser_tts_supported": True,
        "tts_locales": {
            code: spec.speech_locale
            for code in ("en", "te", "hi", "pa", "ta", "kn", "ml", "bn", "mr")
            if (spec := get_language_spec(code))
        },
    }
