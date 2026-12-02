"""Speech-to-text & Text-to-speech capability and audio transcription routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.core.security import get_current_user
from app.models.entities import User
from app.services.speech_service import get_speech_capabilities, transcribe_audio_bytes

router = APIRouter(prefix="/api/speech", tags=["Speech"])


@router.get("/capabilities")
def speech_capabilities(current_user: User = Depends(get_current_user)):
    return get_speech_capabilities()


@router.post("/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),
    language_hint: str = Form(default="en"),
    current_user: User = Depends(get_current_user),
):
    content = await audio.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded audio file is empty.")
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Audio file exceeds 15 MB limit.")

    try:
        res = transcribe_audio_bytes(
            audio_bytes=content,
            filename=audio.filename or "recording.webm",
            content_type=audio.content_type or "audio/webm",
            language_hint=language_hint,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Speech transcription failed: {exc}") from exc

    return {
        "transcript": res.transcript,
        "detected_language": res.detected_language,
        "provider_name": res.provider_name,
        "provider_mode": res.provider_mode,
    }
