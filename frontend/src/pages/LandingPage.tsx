import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Globe2,
  GraduationCap,
  Layers,
  Mic,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { QualityBadge } from "@/components/QualityBadge";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DEFAULT_LANGUAGES } from "@/lib/languages";
import { apiRequest } from "@/lib/api";
import type { TranslationRecord } from "@/types";

const SAMPLE_PROMPTS = [
  "Good morning, students! Today we will learn about the water cycle.",
  "The sun heats water in rivers and oceans. When clouds become heavy, rain falls back to the earth.",
  "Plants need sunlight, water, and air to grow. Observe the bark of the tree.",
];

export const LandingPage: React.FC = () => {
  const [previewText, setPreviewText] = useState(SAMPLE_PROMPTS[0]);
  const [targetLang, setTargetLang] = useState("te");
  const [previewResult, setPreviewResult] = useState<TranslationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runPreview = async () => {
    if (!previewText.trim()) {
      setError("Please enter a short classroom sentence to preview.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<TranslationRecord>("/api/translations/preview", {
        method: "POST",
        body: JSON.stringify({
          text: previewText,
          source_language: "auto",
          target_language: targetLang,
          pedagogical_mode: true,
          save_record: false,
        }),
      });
      setPreviewResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to translation service.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-teal-500 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold text-slate-900">Vernacular</span>
              <span className="hidden sm:inline text-xs font-medium text-slate-500 ml-2">
                Learn in Your Language
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-indigo-600 transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-indigo-600 transition-colors">How It Works</a>
            <a href="#languages" className="hover:text-indigo-600 transition-colors">Languages</a>
            <a href="#quality" className="hover:text-indigo-600 transition-colors">Quality &amp; Safety</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle compact />
            <Link to="/auth">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link to="/auth?mode=register">
              <Button size="sm">
                Get Started <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Live Preview */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-indigo-50/70 via-white to-slate-50 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-6 space-y-6"
            >
              <Badge variant="violet" className="px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" /> Built for Primary School Teachers &amp; Students
              </Badge>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]">
                Every Child Deserves to Learn in Their Own Language.
              </h1>
              <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
                Vernacular translates classroom lessons and spoken explanations into students&rsquo; mother tongues in
                real time—while automatically checking quality, flagging uncertain sentences for teacher review, and
                measuring reliability with BLEU and chrF.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link to="/auth">
                  <Button size="lg">
                    Get Started Free <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#live-preview">
                  <Button variant="outline" size="lg">
                    Try Live Preview
                  </Button>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80 max-w-lg">
                <div>
                  <p className="text-2xl font-bold text-slate-900">{DEFAULT_LANGUAGES.length}</p>
                  <p className="text-xs text-slate-600">Supported Languages</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">3-Tier</p>
                  <p className="text-xs text-slate-600">Quality Gate (G/Y/R)</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">BLEU / chrF</p>
                  <p className="text-xs text-slate-600">Real Evaluation</p>
                </div>
              </div>
            </motion.div>

            {/* Live Product Preview Card */}
            <motion.div
              id="live-preview"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="lg:col-span-6"
            >
              <Card className="border-indigo-100 shadow-lg">
                <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-indigo-50/60 to-teal-50/50 dark:from-indigo-950/50 dark:to-teal-950/40 rounded-t-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Globe2 className="h-4 w-4 text-indigo-600" />
                      Live Classroom Translation Preview
                    </CardTitle>
                    <Badge variant="teal">Interactive</Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_PROMPTS.map((sample, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPreviewText(sample)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 transition-colors"
                      >
                        Sample {idx + 1}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Classroom Lesson Text (max 600 chars)
                    </label>
                    <Textarea
                      value={previewText}
                      onChange={(e) => setPreviewText(e.target.value)}
                      maxLength={600}
                      className="min-h-[96px]"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Student Mother Tongue
                      </label>
                      <Select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
                        {DEFAULT_LANGUAGES.filter((l) => l.code !== "en").map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.name} ({lang.native_name})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="sm:self-end">
                      <Button onClick={runPreview} disabled={loading} className="w-full sm:w-auto h-11">
                        {loading ? "Translating..." : "Translate Preview"}
                      </Button>
                    </div>
                  </div>

                  {error && <Alert variant="error">{error}</Alert>}

                  {previewResult && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <DemoModeBanner
                        providerMode={previewResult.provider_mode}
                        providerName={previewResult.provider_name}
                        notice={previewResult.demo_notice}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                          Translated Output
                        </span>
                        <QualityBadge status={previewResult.quality.status_badge} compact />
                      </div>
                      <p className="text-base font-medium text-slate-900 leading-relaxed">
                        {previewResult.translated_text}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 border-t border-slate-200 pt-2">
                        <span>{previewResult.quality.status_summary}</span>
                        <span>
                          Flagged sentences: {previewResult.quality.flagged_sentence_count} /{" "}
                          {previewResult.quality.total_sentence_count}
                        </span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold text-slate-900">
              Designed for Real Classrooms, Not Generic AI Demos
            </h2>
            <p className="mt-2 text-base text-slate-600">
              Every tool helps teachers deliver clear, trustworthy mother-tongue lessons without needing technical expertise.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Transparent Quality Gating",
                desc: "Combines target script fidelity, numeric checks, length ratios, and ambiguity detection—never trusting model confidence blindly.",
              },
              {
                icon: Layers,
                title: "Classroom Mode for Young Learners",
                desc: "Side-by-side original and regional text with large readable typography, highlighted uncertain lines, and teacher approval controls.",
              },
              {
                icon: Mic,
                title: "Speech-to-Text & Audio Playback",
                desc: "Speak lessons naturally into the microphone and play back translated mother-tongue explanations with play, pause, and replay.",
              },
              {
                icon: BookOpen,
                title: "Reusable Lesson Library",
                desc: "Save reviewed lessons, search by topic or language, and reuse approved translations across classrooms.",
              },
              {
                icon: FlaskConical,
                title: "Real BLEU & chrF Evaluation",
                desc: "Upload human reference translations and compare a raw MT baseline against our pedagogical pipeline with exportable reports.",
              },
              {
                icon: Volume2,
                title: "Minimal Student Data Privacy",
                desc: "No personal student information is collected. Only classroom grade level, subject, and target language are stored.",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <Card key={title} className="hover:border-indigo-200 transition-colors">
                <CardContent className="p-6 space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="font-display text-3xl font-bold text-slate-900">How Vernacular Works</h2>
            <p className="mt-2 text-slate-600">
              A 10-step modular translation and quality verification pipeline built for primary education.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-4">
            {[
              { step: "01", title: "Input Text or Speech", body: "Type a lesson, paste textbook notes, or speak into the classroom microphone." },
              { step: "02", title: "Detect & Normalize", body: "Detects source language, protects decimals/numbers, and expands classroom shorthand." },
              { step: "03", title: "Translate & Assess", body: "Translates sentence by sentence and runs multi-signal script, numeric, and ambiguity checks." },
              { step: "04", title: "Teacher Review & Teach", body: "Flagged sentences are highlighted for quick editing before sharing with students." },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-2">
                <span className="text-xs font-bold tracking-wider text-indigo-600">STEP {item.step}</span>
                <h3 className="text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Languages */}
      <section id="languages" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold text-slate-900">Supported Languages</h2>
            <p className="mt-2 text-slate-600">
              Extensible language registry supporting Indian regional and global languages out of the box.
            </p>
          </div>
          <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            {DEFAULT_LANGUAGES.map((lang) => (
              <Card key={lang.code} className="p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">{lang.script_name}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{lang.native_name}</p>
                <p className="text-sm font-medium text-slate-600">{lang.name}</p>
                <p className="mt-2 text-xs text-slate-500 truncate">{lang.sample_greeting}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Translation Quality Section */}
      <section id="quality" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-2 lg:items-center">
          <div className="space-y-4">
            <h2 className="font-display text-3xl font-bold text-slate-900">
              Honest Quality Indicators Teachers Can Trust
            </h2>
            <p className="text-slate-600">
              AI models can sound confident even when they drop numbers or mistranslate polysemous words like{" "}
              <em>bark</em> or <em>cell</em>. Vernacular never hides uncertainty—and explicitly displays{" "}
              <strong>&ldquo;Quality assessment unavailable&rdquo;</strong> when reliable signals are absent.
            </p>
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-3">
                <QualityBadge status="GREEN" compact />
                <span className="text-sm text-slate-700">High confidence – translation can be used.</span>
              </div>
              <div className="flex items-center gap-3">
                <QualityBadge status="YELLOW" compact />
                <span className="text-sm text-slate-700">Moderate confidence – review recommended.</span>
              </div>
              <div className="flex items-center gap-3">
                <QualityBadge status="RED" compact />
                <span className="text-sm text-slate-700">Low confidence – human verification required.</span>
              </div>
            </div>
          </div>
          <Card className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white border-0 p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-teal-300 text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4" /> Built-in Teacher Safeguards
            </div>
            <h3 className="font-display text-2xl font-bold">Ready to translate your next lesson?</h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              Sign in with the starter teacher account or create your own classroom workspace in seconds.
            </p>
            <div className="pt-2">
              <Link to="/auth">
                <Button variant="teal" size="lg">
                  Open Teacher Workspace <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-indigo-600" />
            <span className="font-semibold text-slate-900">Vernacular – Learn in Your Language</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#languages" className="hover:text-slate-900">Languages</a>
            <Link to="/auth" className="hover:text-slate-900">Teacher Sign In</Link>
            <span>support@vernacular.edu</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
