import React, { useEffect, useState } from "react";
import { BookOpenCheck, CheckCircle2, Eye, Plus, School, Volume2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { QualityBadge } from "@/components/QualityBadge";
import { SentenceComparison } from "@/components/SentenceComparison";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { DEFAULT_LANGUAGES, getLanguageDisplay, getSpeechLocale } from "@/lib/languages";
import { apiRequest } from "@/lib/api";
import type { Classroom, Lesson, TranslationRecord } from "@/types";

export const ClassroomPage: React.FC = () => {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>("");
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeTranslation, setActiveTranslation] = useState<TranslationRecord | null>(null);
  const [studentView, setStudentView] = useState(false);

  // Create Classroom form
  const [showNewClass, setShowNewClass] = useState(false);
  const [clsName, setClsName] = useState("");
  const [clsGrade, setClsGrade] = useState("Grade 3");
  const [clsSubject, setClsSubject] = useState("Environmental Science");
  const [clsTeachLang, setClsTeachLang] = useState("en");
  const [clsTargetLang, setClsTargetLang] = useState("te");

  // Create Lesson form
  const [showNewLesson, setShowNewLesson] = useState(false);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDesc, setLessonDesc] = useState("");
  const [lessonText, setLessonText] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [clsList, lessonList] = await Promise.all([
        apiRequest<Classroom[]>("/api/classrooms"),
        apiRequest<Lesson[]>("/api/lessons"),
      ]);
      setClassrooms(clsList);
      setLessons(lessonList);
      if (clsList.length > 0 && !selectedClassroomId) {
        setSelectedClassroomId(clsList[0].id);
      }
      if (lessonList.length > 0 && !activeLesson) {
        await selectLesson(lessonList[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load classroom sessions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectLesson = async (lesson: Lesson) => {
    setActiveLesson(lesson);
    setActiveTranslation(null);
    if (lesson.latest_translation_id) {
      try {
        const tr = await apiRequest<TranslationRecord>(`/api/translations/${lesson.latest_translation_id}`);
        setActiveTranslation(tr);
      } catch {
        // ignore if missing
      }
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await apiRequest<Classroom>("/api/classrooms", {
        method: "POST",
        body: JSON.stringify({
          name: clsName,
          grade_level: clsGrade,
          subject: clsSubject,
          teaching_language: clsTeachLang,
          target_language: clsTargetLang,
          description: `${clsGrade} ${clsSubject}`,
        }),
      });
      setClassrooms((prev) => [created, ...prev]);
      setSelectedClassroomId(created.id);
      setClsName("");
      setShowNewClass(false);
      setSuccess("Classroom session created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create classroom.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classrooms.find((c) => c.id === selectedClassroomId);
    setSaving(true);
    setError(null);
    try {
      const created = await apiRequest<Lesson>("/api/lessons", {
        method: "POST",
        body: JSON.stringify({
          classroom_id: cls?.id || null,
          title: lessonTitle,
          description: lessonDesc,
          source_language: cls?.teaching_language || "en",
          target_language: cls?.target_language || "te",
          source_text: lessonText,
          auto_translate: true,
        }),
      });
      setLessons((prev) => [created, ...prev]);
      setLessonTitle("");
      setLessonDesc("");
      setLessonText("");
      setShowNewLesson(false);
      setSuccess("Lesson translated and added to classroom.");
      await selectLesson(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create lesson.");
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSentence = async (payload: {
    sentenceId: string;
    action: "approve" | "edit";
    editedTranslation?: string;
    adequacyRating?: number;
  }) => {
    if (!activeTranslation?.id) return;
    const updated = await apiRequest<TranslationRecord>(`/api/translations/${activeTranslation.id}/review`, {
      method: "POST",
      body: JSON.stringify({
        sentence_id: payload.sentenceId,
        action: payload.action,
        edited_translation: payload.editedTranslation,
        adequacy_rating: payload.adequacyRating,
      }),
    });
    setActiveTranslation(updated);
    const refreshed = await apiRequest<Lesson[]>("/api/lessons");
    setLessons(refreshed);
    const match = refreshed.find((l) => l.id === activeLesson?.id);
    if (match) setActiveLesson(match);
    setSuccess("Sentence review saved.");
  };

  const handleApproveLesson = async () => {
    if (!activeLesson) return;
    const updated = await apiRequest<Lesson>(`/api/lessons/${activeLesson.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "approved" }),
    });
    setActiveLesson(updated);
    setLessons((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    setSuccess("Lesson approved and marked ready for students.");
  };

  const speakStudentLesson = () => {
    if (!activeLesson?.translated_text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activeLesson.translated_text);
    utter.lang = getSpeechLocale(activeLesson.target_language);
    utter.rate = 0.9; // slightly slower for primary school comprehension
    window.speechSynthesis.speak(utter);
  };

  const filteredLessons = selectedClassroomId
    ? lessons.filter((l) => l.classroom_id === selectedClassroomId || !l.classroom_id)
    : lessons;

  return (
    <AppShell
      title="Classroom Mode"
      subtitle="Manage classroom sessions, review flagged lesson sentences, and switch to Student-Friendly Reading View."
    >
      {error && <Alert variant="error">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" onClick={() => setShowNewClass((v) => !v)}>
            <Plus className="h-4 w-4" /> New Classroom
          </Button>
          <Button onClick={() => setShowNewLesson((v) => !v)}>
            <Plus className="h-4 w-4" /> Add Classroom Lesson
          </Button>
        </div>

        <Button variant={studentView ? "teal" : "outline"} onClick={() => setStudentView((v) => !v)}>
          <Eye className="h-4 w-4" />
          {studentView ? "Exit Student Reading Mode" : "Student-Friendly Reading Mode"}
        </Button>
      </div>

      {showNewClass && (
        <Card>
          <CardHeader>
            <CardTitle>Create Classroom Session</CardTitle>
            <CardDescription>Only grade level, subject, and language settings are stored—no student personal data.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateClassroom} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Input
                required
                placeholder="Classroom name (e.g. Class 4A)"
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                className="lg:col-span-2"
              />
              <Input required placeholder="Grade (e.g. Grade 4)" value={clsGrade} onChange={(e) => setClsGrade(e.target.value)} />
              <Select value={clsTeachLang} onChange={(e) => setClsTeachLang(e.target.value)}>
                {DEFAULT_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    Teach: {l.name}
                  </option>
                ))}
              </Select>
              <Select value={clsTargetLang} onChange={(e) => setClsTargetLang(e.target.value)}>
                {DEFAULT_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    Students: {l.name}
                  </option>
                ))}
              </Select>
              <Input
                required
                placeholder="Subject (e.g. Science)"
                value={clsSubject}
                onChange={(e) => setClsSubject(e.target.value)}
                className="sm:col-span-2"
              />
              <Button type="submit" disabled={saving}>
                {saving ? "Creating..." : "Save Classroom"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {showNewLesson && (
        <Card>
          <CardHeader>
            <CardTitle>Create &amp; Translate Classroom Lesson</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateLesson} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  required
                  placeholder="Lesson title (e.g. The Solar System)"
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                />
                <Input
                  placeholder="Short description for students"
                  value={lessonDesc}
                  onChange={(e) => setLessonDesc(e.target.value)}
                />
              </div>
              <Textarea
                required
                placeholder="Enter lesson sentences to translate for your class..."
                value={lessonText}
                onChange={(e) => setLessonText(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowNewLesson(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Translating Lesson..." : "Translate & Save Lesson"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {!loading && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left selector */}
          <div className="lg:col-span-4 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <School className="h-4 w-4 text-indigo-600" /> Classrooms ({classrooms.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {classrooms.length === 0 ? (
                  <p className="text-sm text-slate-500">No classrooms yet. Create one above.</p>
                ) : (
                  classrooms.map((cls) => (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassroomId(cls.id)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors ${
                        selectedClassroomId === cls.id
                          ? "border-indigo-300 bg-indigo-50/70"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <p className="font-semibold text-sm text-slate-900">{cls.name}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {cls.grade_level} · {cls.subject} · {cls.teaching_language.toUpperCase()} →{" "}
                        {cls.target_language.toUpperCase()}
                      </p>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Classroom Lessons ({filteredLessons.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {filteredLessons.length === 0 ? (
                  <p className="text-sm text-slate-500">No lessons in this classroom yet.</p>
                ) : (
                  filteredLessons.map((lesson) => (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => selectLesson(lesson)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors ${
                        activeLesson?.id === lesson.id
                          ? "border-indigo-400 bg-indigo-50/60"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm text-slate-900 truncate">{lesson.title}</p>
                        <Badge variant={lesson.status === "approved" ? "green" : "yellow"}>{lesson.status}</Badge>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                        <span>{getLanguageDisplay(lesson.target_language)}</span>
                        {lesson.quality_badge && <QualityBadge status={lesson.quality_badge} compact />}
                      </div>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right active lesson view */}
          <div className="lg:col-span-8 space-y-5">
            {!activeLesson ? (
              <Card className="p-10 text-center text-slate-500">
                Select a classroom lesson on the left or create a new lesson to start teaching.
              </Card>
            ) : studentView ? (
              /* Student-Friendly Primary School Reading Interface */
              <Card className="border-2 border-teal-200 bg-gradient-to-b from-teal-50/50 to-white dark:from-teal-950/30 dark:to-slate-900 p-6 sm:p-10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Badge variant="teal">Student Reading View</Badge>
                    <h2 className="mt-2 font-display text-3xl font-bold text-slate-900">{activeLesson.title}</h2>
                    {activeLesson.description && (
                      <p className="mt-1 text-base text-slate-600">{activeLesson.description}</p>
                    )}
                  </div>
                  <Button variant="teal" size="lg" onClick={speakStudentLesson}>
                    <Volume2 className="h-5 w-5" /> Read Aloud
                  </Button>
                </div>

                <div className="rounded-2xl border border-teal-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    In {getLanguageDisplay(activeLesson.target_language)}
                  </p>
                  <p className="text-2xl sm:text-3xl font-semibold leading-relaxed text-slate-900">
                    {activeLesson.translated_text}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Original Teacher Text ({getLanguageDisplay(activeLesson.source_language)})
                  </p>
                  <p className="text-lg text-slate-700 leading-relaxed">{activeLesson.source_text}</p>
                </div>
              </Card>
            ) : (
              /* Teacher Classroom Review Interface */
              <>
                {activeTranslation && (
                  <DemoModeBanner
                    providerMode={activeTranslation.provider_mode}
                    providerName={activeTranslation.provider_name}
                    notice={activeTranslation.demo_notice}
                  />
                )}
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-xl">{activeLesson.title}</CardTitle>
                          <Badge variant={activeLesson.status === "approved" ? "green" : "yellow"}>
                            {activeLesson.status}
                          </Badge>
                        </div>
                        {activeLesson.description && (
                          <CardDescription className="mt-1">{activeLesson.description}</CardDescription>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={speakStudentLesson}>
                          <Volume2 className="h-4 w-4" /> Listen
                        </Button>
                        {activeLesson.status !== "approved" && (
                          <Button size="sm" variant="teal" onClick={handleApproveLesson}>
                            <CheckCircle2 className="h-4 w-4" /> Mark Lesson Approved
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {activeTranslation ? (
                      <SentenceComparison
                        sentences={activeTranslation.sentences}
                        canReview
                        onReviewSentence={handleReviewSentence}
                      />
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl bg-slate-50 p-4 border">
                          <p className="text-xs font-semibold text-slate-500 mb-1">Original</p>
                          <p className="text-base">{activeLesson.source_text}</p>
                        </div>
                        <div className="rounded-xl bg-white p-4 border">
                          <p className="text-xs font-semibold text-indigo-600 mb-1">Translated</p>
                          <p className="text-base font-medium">{activeLesson.translated_text}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpenCheck className="h-4 w-4 text-teal-600" />
                        Flagged sentences appear highlighted in yellow or red for quick editing.
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
};
