import React, { useEffect, useState } from "react";
import { CopyPlus, Edit3, Save, Search, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { QualityBadge } from "@/components/QualityBadge";
import { DEFAULT_LANGUAGES, getLanguageDisplay } from "@/lib/languages";
import { apiRequest } from "@/lib/api";
import { formatDateShort } from "@/lib/utils";
import type { Lesson } from "@/types";

export const LibraryPage: React.FC = () => {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [search, setSearch] = useState("");
  const [langFilter, setLangFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSource, setEditSource] = useState("");
  const [editTranslated, setEditTranslated] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadLessons = async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (langFilter) params.set("target_language", langFilter);
    if (statusFilter) params.set("status", statusFilter);
    try {
      const data = await apiRequest<Lesson[]>(`/api/lessons?${params.toString()}`);
      setLessons(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load lesson library.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLessons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langFilter, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadLessons();
  };

  const startEdit = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setEditTitle(lesson.title);
    setEditSource(lesson.source_text);
    setEditTranslated(lesson.translated_text);
  };

  const saveEdit = async () => {
    if (!editingLesson) return;
    try {
      const updated = await apiRequest<Lesson>(`/api/lessons/${editingLesson.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle,
          source_text: editSource,
          translated_text: editTranslated,
        }),
      });
      setLessons((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      setEditingLesson(null);
      setNotice("Lesson updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update lesson.");
    }
  };

  const handleReuse = async (lessonId: string) => {
    try {
      const cloned = await apiRequest<Lesson>(`/api/lessons/${lessonId}/reuse`, { method: "POST" });
      setLessons((prev) => [cloned, ...prev]);
      setNotice(`Cloned "${cloned.title}" into your lesson library.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reuse lesson.");
    }
  };

  const handleDelete = async (lessonId: string) => {
    try {
      await apiRequest(`/api/lessons/${lessonId}`, { method: "DELETE" });
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      setNotice("Lesson removed from library.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete lesson.");
    }
  };

  return (
    <AppShell
      title="Lesson Library"
      subtitle="Search saved lessons, filter by mother tongue, edit translations, and reuse approved materials."
    >
      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lesson titles or translated content..."
                className="pl-10"
              />
            </div>
            <div className="sm:col-span-3">
              <Select value={langFilter} onChange={(e) => setLangFilter(e.target.value)}>
                <option value="">All Target Languages</option>
                {DEFAULT_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native_name})
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="approved">Approved</option>
                <option value="in_review">In Review</option>
                <option value="draft">Draft</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" className="w-full h-11">
                Search
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {editingLesson && (
        <Card className="border-indigo-300">
          <CardHeader>
            <CardTitle>Edit Lesson: {editingLesson.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            <div className="grid gap-4 md:grid-cols-2">
              <Textarea value={editSource} onChange={(e) => setEditSource(e.target.value)} />
              <Textarea value={editTranslated} onChange={(e) => setEditTranslated(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingLesson(null)}>
                <X className="h-4 w-4" /> Cancel
              </Button>
              <Button onClick={saveEdit}>
                <Save className="h-4 w-4" /> Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading saved lessons...</p>
      ) : lessons.length === 0 ? (
        <Card className="p-10 text-center text-slate-500">
          No lessons match your filters. Create one from Classroom Mode or the Translation Workspace.
        </Card>
      ) : (
        <div className="grid gap-4">
          {lessons.map((lesson) => (
            <Card key={lesson.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-slate-900">{lesson.title}</h3>
                      <Badge variant={lesson.status === "approved" ? "green" : "yellow"}>{lesson.status}</Badge>
                      {lesson.quality_badge && <QualityBadge status={lesson.quality_badge} compact />}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {getLanguageDisplay(lesson.source_language)} → {getLanguageDisplay(lesson.target_language)} · Updated{" "}
                      {formatDateShort(lesson.updated_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => startEdit(lesson)}>
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleReuse(lesson.id)}>
                      <CopyPlus className="h-3.5 w-3.5" /> Reuse
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleDelete(lesson.id)}>
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 border">
                    {lesson.source_text}
                  </div>
                  <div className="rounded-xl bg-white p-3 text-sm font-medium text-slate-900 border">
                    {lesson.translated_text || "Not yet translated."}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
};
