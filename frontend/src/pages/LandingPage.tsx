import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  Mic,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { QualityBadge } from "@/components/QualityBadge";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DEFAULT_LANGUAGES } from "@/lib/languages";
import { apiRequest } from "@/lib/api";
import type { TranslationRecord } from "@/types";

const SAMPLE_PROMPTS = [
  {
    label: "Water cycle",
    text: "Good morning, students! Today we will learn about the water cycle.",
  },
  {
    label: "Rain & clouds",
    text: "The sun heats water in rivers and oceans. When clouds become heavy, rain falls back to the earth.",
  },
  {
    label: "Tree bark (ambiguous)",
    text: "Plants need sunlight, water, and air to grow. Observe the bark of the tree.",
  },
];

const INDIAN_CODES = new Set(["te", "hi", "pa", "ta", "kn", "ml", "bn", "mr", "gu", "ur"]);

export const LandingPage: React.FC = () => {
  const [previewText, setPreviewText] = useState(SAMPLE_PROMPTS[0].text);
  const [targetLang, setTargetLang] = useState("te");
  const [previewResult, setPreviewResult] = useState<TranslationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [langTab, setLangTab] = useState<"all" | "indian" | "global">("all");

  const runPreview = async () => {
    if (!previewText.trim()) return;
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
          input_type: "text",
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

  const visibleLanguages = DEFAULT_LANGUAGES.filter((lang) => {
    if (langTab === "indian") return INDIAN_CODES.has(lang.code);
    if (langTab === "global") return !INDIAN_CODES.has(lang.code);
    return true;
  });

  const handleSelectLanguage = (code: string) => {
    if (code === "en") return;
    setTargetLang(code);
    document.getElementById("live-preview")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-stone-900 dark:bg-[#121413] dark:text-stone-100">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5DFD3] bg-[#FAF8F4]/95 backdrop-blur dark:border-stone-800 dark:bg-[#121413]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F6E58] text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">Vernacular</span>
              <span className="hidden sm:block text-[11px] text-stone-500">Learn in Your Language</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-stone-300">
            <a href="#workflow" className="hover:text-[#1F6E58] dark:hover:text-emerald-400 transition-colors">
              Classroom Workflow
            </a>
            <a href="#languages" className="hover:text-[#1F6E58] dark:hover:text-emerald-400 transition-colors">
              Languages ({DEFAULT_LANGUAGES.length})
            </a>
            <a href="#checks" className="hover:text-[#1F6E58] dark:hover:text-emerald-400 transition-colors">
              Teacher Checks
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle compact />
            <Link to="/auth">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link to="/auth?mode=register">
              <Button size="sm">
                Open Workspace <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Live Classroom Desk */}
      <section className="border-b border-[#E5DFD3] bg-[#FFFDF9] dark:border-stone-800 dark:bg-[#161917] py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-6 space-y-6 pt-2">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#DFD7C8] bg-[#F5F1E8] px-3 py-1 text-xs font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-300">
              For multilingual primary classrooms
            </p>

            <h1 className="font-serif text-4xl sm:text-5xl font-bold tracking-tight text-stone-900 dark:text-stone-100 leading-[1.12]">
              Teach every lesson in the language your students speak at home.
            </h1>

            <p className="text-base sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
              Turn textbook notes or spoken explanations into clear Telugu, Hindi, Spanish, Tamil, and 17 other
              languages, with simple checks that spot tricky words and dropped numbers before class starts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/auth">
                <Button size="lg">
                  Start Teaching <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#live-preview">
                <Button variant="outline" size="lg">
                  Try a Sentence Below
                </Button>
              </a>
            </div>

            {/* Grounded classroom trust strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[#E5DFD3] dark:border-stone-800 text-sm">
              <div>
                <p className="font-semibold text-stone-900 dark:text-stone-100">{DEFAULT_LANGUAGES.length} Languages</p>
                <p className="text-xs text-stone-500 mt-0.5">Indian &amp; global scripts</p>
              </div>
              <div>
                <p className="font-semibold text-stone-900 dark:text-stone-100">Teacher Review</p>
                <p className="text-xs text-stone-500 mt-0.5">Edit any flagged sentence</p>
              </div>
              <div>
                <p className="font-semibold text-stone-900 dark:text-stone-100">No Student PII</p>
                <p className="text-xs text-stone-500 mt-0.5">Only grade &amp; subject stored</p>
              </div>
            </div>
          </div>

          {/* Interactive Lesson Card */}
          <div id="live-preview" className="lg:col-span-6">
            <Card className="border-[#DFD7C8] shadow-sm">
              <CardHeader className="border-b border-[#EDE7DC] bg-[#F8F5EE] dark:border-stone-800 dark:bg-[#1E2220] rounded-t-2xl py-4">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base font-semibold">Try a lesson snippet</CardTitle>
                  <span className="text-xs text-stone-500">Live translation</span>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-stone-500 mr-1">Examples:</span>
                  {SAMPLE_PROMPTS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => setPreviewText(sample.text)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        previewText === sample.text
                          ? "border-[#1F6E58] bg-[#E9F3EF] text-[#185846] dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "border-[#E0D9CC] bg-[#FAF8F4] text-stone-700 hover:bg-[#EFEBE1] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                      }`}
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">
                    Lesson text in English or any supported language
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
                    <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1">
                      Translate into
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
                      {loading ? "Translating..." : "Translate"}
                    </Button>
                  </div>
                </div>

                {error && <Alert variant="error">{error}</Alert>}

                {previewResult && (
                  <div className="space-y-3 rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] dark:border-stone-700 dark:bg-[#141715] p-4">
                    <DemoModeBanner
                      providerMode={previewResult.provider_mode}
                      providerName={previewResult.provider_name}
                      notice={previewResult.demo_notice}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1F6E58] dark:text-emerald-400">
                        {DEFAULT_LANGUAGES.find((l) => l.code === previewResult.target_language)?.name ||
                          previewResult.target_language.toUpperCase()}{" "}
                        translation
                      </span>
                      <QualityBadge status={previewResult.quality.status_badge} compact />
                    </div>
                    <p className="text-base font-medium text-stone-900 dark:text-stone-100 leading-relaxed">
                      {previewResult.translated_text}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 border-t border-[#E5DFD3] dark:border-stone-800 pt-2">
                      <span>{previewResult.quality.status_summary}</span>
                      <span>
                        Flagged: {previewResult.quality.flagged_sentence_count} /{" "}
                        {previewResult.quality.total_sentence_count}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Classroom Workflow (Asymmetrical editorial layout instead of 6 generic boxes) */}
      <section id="workflow" className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C2592B] dark:text-amber-400">
              How teachers use it daily
            </p>
            <h2 className="font-serif text-3xl font-bold text-stone-900 dark:text-stone-100 leading-tight">
              Built around the way a real lesson comes together.
            </h2>
            <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
              Automatic translations often trip over textbook shorthand like &ldquo;Fig. 1&rdquo; or words with two
              meanings like &ldquo;bark&rdquo; and &ldquo;cell&rdquo;. Vernacular expands shorthand first, checks the
              output, and puts questionable lines right in front of you to approve or fix.
            </p>
            <div className="pt-2">
              <Link to="/auth">
                <Button variant="outline">
                  Try the Teacher Workspace <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {[
              {
                icon: BookOpen,
                title: "1. Paste a textbook paragraph or speak aloud",
                body: "Expand classroom shorthand automatically, preserve decimals and page numbers, and switch between typing or microphone dictation.",
              },
              {
                icon: ShieldCheck,
                title: "2. Review flagged lines in plain sight",
                body: "Every sentence is checked for target script coverage, matching numbers, length balance, and double-meaning words before students see it.",
              },
              {
                icon: Volume2,
                title: "3. Read side-by-side in Classroom Mode",
                body: "Display large bilingual sentences for the whole class, play audio aloud, and save approved lessons in your school library for next term.",
              },
              {
                icon: Mic,
                title: "4. Measure quality with BLEU & chrF",
                body: "Upload your own human-translated reference sheets to compare raw machine output against the classroom pipeline and export CSV reports.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="flex gap-4 rounded-2xl border border-[#E5DFD3] bg-[#FFFDF9] p-5 dark:border-stone-800 dark:bg-[#191C1A]"
              >
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9F3EF] text-[#1F6E58] dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-stone-900 dark:text-stone-100">{title}</h3>
                  <p className="mt-1 text-sm text-stone-600 dark:text-stone-400 leading-relaxed">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Language Directory */}
      <section id="languages" className="border-y border-[#E5DFD3] bg-[#FFFDF9] dark:border-stone-800 dark:bg-[#161917] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-3xl font-bold text-stone-900 dark:text-stone-100">
                {DEFAULT_LANGUAGES.length} supported languages
              </h2>
              <p className="mt-1 text-stone-600 dark:text-stone-400">
                Click any language to load it into the translator above.
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-[#DFD7C8] bg-[#FAF8F4] p-1 dark:border-stone-700 dark:bg-stone-900 self-start">
              {(
                [
                  { id: "all", label: `All (${DEFAULT_LANGUAGES.length})` },
                  { id: "indian", label: "Indian (10)" },
                  { id: "global", label: "Global (11)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLangTab(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    langTab === tab.id
                      ? "bg-[#1F6E58] text-white"
                      : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {visibleLanguages.map((lang) => {
              const isSelected = targetLang === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleSelectLanguage(lang.code)}
                  className={`text-left rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? "border-[#1F6E58] bg-[#E9F3EF]/70 dark:border-emerald-500 dark:bg-emerald-950/40"
                      : "border-[#E5DFD3] bg-[#FAF8F4] hover:border-[#C9BFA9] dark:border-stone-800 dark:bg-[#191C1A] dark:hover:border-stone-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
                      {lang.script_name}
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-[#1F6E58] dark:text-emerald-400" />}
                  </div>
                  <p className="mt-1 text-lg font-bold text-stone-900 dark:text-stone-100">{lang.native_name}</p>
                  <p className="text-sm text-stone-600 dark:text-stone-400">{lang.name}</p>
                  <p className="mt-2 text-xs text-stone-500 truncate">{lang.sample_greeting}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Honest Quality Checks */}
      <section id="checks" className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid gap-8 lg:grid-cols-2 lg:items-center">
          <div className="space-y-4">
            <h2 className="font-serif text-3xl font-bold text-stone-900 dark:text-stone-100">
              Clear checks before your lesson reaches the board
            </h2>
            <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
              Instead of pretending every automated translation is right, Vernacular flags uncertain sentences clearly
              and shows <strong>&ldquo;Quality assessment unavailable&rdquo;</strong> whenever text cannot be verified.
            </p>
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-3">
                <QualityBadge status="GREEN" compact />
                <span className="text-sm text-stone-700 dark:text-stone-300">
                  Script, numbers, and length look right—ready for class.
                </span>
              </div>
              <div className="flex items-center gap-3">
                <QualityBadge status="YELLOW" compact />
                <span className="text-sm text-stone-700 dark:text-stone-300">
                  Contains an ambiguous word or idiom—worth a quick look.
                </span>
              </div>
              <div className="flex items-center gap-3">
                <QualityBadge status="RED" compact />
                <span className="text-sm text-stone-700 dark:text-stone-300">
                  Numbers or script didn&rsquo;t match—please edit before teaching.
                </span>
              </div>
            </div>
          </div>

          <Card className="border-[#DFD7C8] bg-[#1F3A32] text-stone-50 dark:border-stone-800 dark:bg-[#1A2D27] p-6 sm:p-8 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
              Starter classroom account included
            </p>
            <h3 className="font-serif text-2xl font-bold text-white">Ready to prepare your next lesson?</h3>
            <p className="text-emerald-100/90 text-sm leading-relaxed">
              Sign in right away with the demo teacher account or create your own classroom workspace in under a minute.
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
      <footer className="border-t border-[#E5DFD3] dark:border-stone-800 py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-stone-600 dark:text-stone-400">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-[#1F6E58] dark:text-emerald-400" />
            <span className="font-semibold text-stone-900 dark:text-stone-100">Vernacular</span>
            <span className="text-stone-400">·</span>
            <span>Learn in Your Language</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#workflow" className="hover:text-stone-900 dark:hover:text-stone-100">Workflow</a>
            <a href="#languages" className="hover:text-stone-900 dark:hover:text-stone-100">Languages</a>
            <Link to="/auth" className="hover:text-stone-900 dark:hover:text-stone-100">Teacher Sign In</Link>
            <span>support@vernacular.edu</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
