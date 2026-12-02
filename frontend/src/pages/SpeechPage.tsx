import React, { useEffect, useRef, useState } from "react";
import { Languages, Mic, MicOff, Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { QualityBadge } from "@/components/QualityBadge";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { DEFAULT_LANGUAGES, getSpeechLocale } from "@/lib/languages";
import { apiRequest } from "@/lib/api";
import type { TranslationRecord } from "@/types";

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const SpeechPage: React.FC = () => {
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("te");
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [serverSttAvailable, setServerSttAvailable] = useState(false);

  const [result, setResult] = useState<TranslationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playbackState, setPlaybackState] = useState<"idle" | "playing" | "paused">("idle");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    apiRequest<{ server_stt_available: boolean }>("/api/speech/capabilities")
      .then((cap) => setServerSttAvailable(cap.server_stt_available))
      .catch(() => setServerSttAvailable(false));

    return () => {
      recognitionRef.current?.stop();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startMicrophone = async () => {
    setError(null);
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

    if (SpeechRecCtor) {
      try {
        // Request explicit microphone permission first for clear error reporting
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((t) => t.stop());
        }
        const rec = new SpeechRecCtor();
        rec.lang = getSpeechLocale(sourceLang);
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i += 1) {
            combined += `${event.results[i][0].transcript} `;
          }
          setTranscript(combined.trim());
        };
        rec.onerror = (ev) => {
          setError(`Microphone speech recognition error: ${ev.error}. You can also type or paste your spoken text.`);
          setListening(false);
        };
        rec.onend = () => setListening(false);
        recognitionRef.current = rec;
        rec.start();
        setListening(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? `Microphone access denied or unavailable: ${err.message}`
            : "Microphone permission denied."
        );
      }
      return;
    }

    // Fallback: record audio and send to backend Whisper endpoint if configured
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Speech recognition is not supported in this browser. Please type your spoken lesson below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const form = new FormData();
        form.append("audio", blob, "classroom.webm");
        form.append("language_hint", sourceLang);
        setLoading(true);
        try {
          const stt = await apiRequest<{ transcript: string }>("/api/speech/transcribe", {
            method: "POST",
            body: form,
          });
          setTranscript(stt.transcript);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Audio transcription failed.");
        } finally {
          setLoading(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingAudio(true);
    } catch (err) {
      setError(err instanceof Error ? `Microphone permission error: ${err.message}` : "Microphone unavailable.");
    }
  };

  const stopMicrophone = () => {
    recognitionRef.current?.stop();
    setListening(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      setRecordingAudio(false);
    }
  };

  const handleTranslateSpeech = async () => {
    if (!transcript.trim()) {
      setError("Record speech or enter a transcript before translating.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<TranslationRecord>("/api/translations", {
        method: "POST",
        body: JSON.stringify({
          text: transcript,
          source_language: sourceLang,
          target_language: targetLang,
          pedagogical_mode: true,
          input_type: "speech",
          save_record: true,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speech translation failed.");
    } finally {
      setLoading(false);
    }
  };

  const playTranslation = () => {
    if (!result?.translated_text || !("speechSynthesis" in window)) {
      setError("Audio playback is unavailable in this browser.");
      return;
    }
    if (playbackState === "paused") {
      window.speechSynthesis.resume();
      setPlaybackState("playing");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(result.translated_text);
    utter.lang = getSpeechLocale(result.target_language);
    utter.onend = () => setPlaybackState("idle");
    utter.onerror = () => setPlaybackState("idle");
    setPlaybackState("playing");
    window.speechSynthesis.speak(utter);
  };

  const pauseTranslation = () => {
    if ("speechSynthesis" in window && playbackState === "playing") {
      window.speechSynthesis.pause();
      setPlaybackState("paused");
    }
  };

  const replayTranslation = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setPlaybackState("idle");
      setTimeout(playTranslation, 60);
    }
  };

  return (
    <AppShell
      title="Speech Translation Studio"
      subtitle="Speak classroom explanations into the microphone, inspect the live transcript, translate, and play mother-tongue audio."
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Voice Input &amp; Language Controls</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Spoken Language
              </label>
              <Select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)}>
                {DEFAULT_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native_name})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Target Mother Tongue
              </label>
              <Select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
                {DEFAULT_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native_name})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!listening && !recordingAudio ? (
              <Button size="lg" onClick={startMicrophone}>
                <Mic className="h-4 w-4" /> Start Classroom Microphone
              </Button>
            ) : (
              <Button size="lg" variant="destructive" onClick={stopMicrophone}>
                <MicOff className="h-4 w-4" /> Stop Recording
              </Button>
            )}
            <span className="text-xs text-slate-500">
              {listening || recordingAudio
                ? "Listening... speak clearly into your microphone."
                : serverSttAvailable
                  ? "Browser Web Speech + Whisper STT fallback ready."
                  : "Uses browser Web Speech recognition (or edit transcript directly below)."}
            </span>
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Original Transcript</label>
            <Textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Your spoken words will appear here. You can edit or refine the transcript before translating..."
              className="min-h-[130px]"
            />
          </div>

          <div className="flex justify-end">
            <Button size="lg" onClick={handleTranslateSpeech} disabled={loading}>
              <Languages className="h-4 w-4" />
              {loading ? "Translating Speech..." : "Translate Transcript"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <div className="space-y-4">
          <DemoModeBanner
            providerMode={result.provider_mode}
            providerName={result.provider_name}
            notice={result.demo_notice}
          />
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Volume2 className="h-4 w-4 text-indigo-600" />
                  Translated Classroom Audio &amp; Text
                </CardTitle>
                <QualityBadge status={result.quality.status_badge} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Original Transcript
                  </p>
                  <p className="text-base text-slate-900">{result.source_text}</p>
                </div>
                <div className="rounded-xl border bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">
                    Translated Output
                  </p>
                  <p className="text-lg font-semibold text-slate-900">{result.translated_text}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200 pt-4">
                <Button variant="teal" onClick={playTranslation} disabled={playbackState === "playing"}>
                  <Play className="h-4 w-4" /> Play
                </Button>
                <Button variant="outline" onClick={pauseTranslation} disabled={playbackState !== "playing"}>
                  <Pause className="h-4 w-4" /> Pause
                </Button>
                <Button variant="outline" onClick={replayTranslation}>
                  <RotateCcw className="h-4 w-4" /> Replay
                </Button>
                <span className="text-xs text-slate-500 ml-2">
                  Status: {playbackState === "idle" ? "Ready" : playbackState === "playing" ? "Speaking..." : "Paused"}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
};
