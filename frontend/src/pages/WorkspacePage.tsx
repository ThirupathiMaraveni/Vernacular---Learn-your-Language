import React, { useEffect, useState } from "react";
import { Check, Copy, Eraser, Languages, Sparkles, Volume2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { QualityPanel } from "@/components/QualityPanel";
import { SentenceComparison } from "@/components/SentenceComparison";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { DEFAULT_LANGUAGES, getLanguageDisplay, getSpeechLocale } from "@/lib/languages";
import { apiRequest } from "@/lib/api";
import type { LanguageInfo, TranslationRecord } from "@/types";

export const WorkspacePage: React.FC = () => {
  const [languages, setLanguages] = useState<LanguageInfo[]>(DEFAULT_LANGUAGES);
  const [sourceText, setSourceText] = useState(
    "Good morning, students! Today we will learn about the water cycle. Observe the bark of the tree in Fig. 1."
  );
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("te");
  const [pedagogicalMode, setPedagogicalMode] = useState(true);

  const [result, setResult] = useState<TranslationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiRequest<{ languages: LanguageInfo[] }>("/api/translations/languages")
      .then((res) => setLanguages(res.languages))
      .catch(() => {
        // fallback to defaults
      });
  }, []);

  const handleTranslate = async () => {
    if (!sourceText.trim()) {
      setError("Please enter lesson text before translating.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<TranslationRecord>("/api/translations", {
        method: "POST",
        body: JSON.stringify({
          text: sourceText,
          source_language: sourceLang,
          target_language: targetLang,
          pedagogical_mode: pedagogicalMode,
          input_type: "text",
          save_record: true,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Translation failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.translated_text) return;
    await navigator.clipboard.writeText(result.translated_text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSpeak = () => {
    if (!result?.translated_text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(result.translated_text);
    utter.lang = getSpeechLocale(result.target_language, languages);
    window.speechSynthesis.speak(utter);
  };

  const handleReviewSentence = async (payload: {
    sentenceId: string;
    action: "approve" | "edit";
    editedTranslation?: string;
    adequacyRating?: number;
  }) => {
    if (!result?.id) return;
    const updated = await apiRequest<TranslationRecord>(`/api/translations/${result.id}/review`, {
      method: "POST",
      body: JSON.stringify({
        sentence_id: payload.sentenceId,
        action: payload.action,
        edited_translation: payload.editedTranslation,
        adequacy_rating: payload.adequacyRating,
      }),
    });
    setResult(updated);
  };

  return (
    <AppShell
      title="Translation Workspace"
      subtitle="Translate classroom material with automatic language detection, sentence-level quality flags, and teacher review."
    >
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Source Language
              </label>
              <Select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)}>
                <option value="auto">Auto-Detect Source Language</option>
                {languages.map((l) => (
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
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native_name})
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-end">
              <label className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pedagogicalMode}
                  onChange={(e) => setPedagogicalMode(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Primary School Clarity Mode
              </label>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-800">Original Classroom Content</label>
                {result && (
                  <Badge variant="blue">
                    Detected: {getLanguageDisplay(result.detected_source_language, languages)}
                  </Badge>
                )}
              </div>
              <Textarea
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="Type or paste a lesson explanation for your students..."
                className="min-h-[180px]"
              />
            </div>

            {/* Translated Output */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800">Translated Mother-Tongue Output</span>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={handleSpeak} disabled={!result?.translated_text}>
                    <Volume2 className="h-3.5 w-3.5" /> Listen
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleCopy} disabled={!result?.translated_text}>
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              </div>
              <div className="min-h-[180px] rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-base leading-relaxed text-slate-900">
                {loading ? (
                  <p className="text-slate-500 animate-pulse">Running 10-step translation &amp; quality pipeline...</p>
                ) : result ? (
                  <p className="whitespace-pre-wrap font-medium">{result.translated_text}</p>
                ) : (
                  <p className="text-slate-400">Your translated classroom output will appear here.</p>
                )}
              </div>
            </div>
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              variant="outline"
              onClick={() => {
                setSourceText("");
                setResult(null);
                setError(null);
              }}
            >
              <Eraser className="h-4 w-4" /> Clear
            </Button>
            <Button size="lg" onClick={handleTranslate} disabled={loading}>
              <Languages className="h-4 w-4" />
              {loading ? "Translating..." : "Translate & Assess Quality"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <div className="space-y-6">
          <DemoModeBanner
            providerMode={result.provider_mode}
            providerName={result.provider_name}
            notice={result.demo_notice}
          />
          <QualityPanel quality={result.quality} />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Sentence-by-Sentence Comparison &amp; Human Review
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SentenceComparison
                sentences={result.sentences}
                canReview
                onReviewSentence={handleReviewSentence}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
};
