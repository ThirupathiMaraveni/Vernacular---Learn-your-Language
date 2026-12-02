import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Languages,
  Plus,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, Progress } from "@/components/ui/alert";
import { QualityBadge } from "@/components/QualityBadge";
import { apiRequest } from "@/lib/api";
import { formatDateShort } from "@/lib/utils";
import type { AnalyticsOverview } from "@/types";

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<AnalyticsOverview>("/api/analytics/overview")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Teacher Dashboard"
      subtitle="Overview of your translated lessons, quality checks, and classroom language activity."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Link to="/workspace">
            <Button>
              <Languages className="h-4 w-4" /> New Translation
            </Button>
          </Link>
          <Link to="/classroom">
            <Button variant="outline">
              <Plus className="h-4 w-4" /> Create Lesson
            </Button>
          </Link>
        </div>
        <Link to="/evaluation" className="text-sm font-medium text-indigo-700 hover:underline inline-flex items-center gap-1">
          View BLEU &amp; chrF Evaluation <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Card key={n} className="h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      )}

      {error && <Alert variant="error">{error}</Alert>}

      {!loading && data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5 flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Lessons Translated</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{data.total_lessons_translated}</p>
                </div>
                <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                  <BookOpen className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Translations</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{data.total_translations_generated}</p>
                </div>
                <div className="rounded-xl bg-violet-50 p-2.5 text-violet-600">
                  <Sparkles className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Average Quality</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {data.average_quality_pct !== null ? `${data.average_quality_pct}%` : "Unavailable"}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Flagged Output Rate</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{data.flagged_translation_pct}%</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Language Usage Chart */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Language Usage Statistics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.language_usage.length === 0 ? (
                  <p className="text-sm text-slate-500">No translations recorded yet. Translate a lesson to see language breakdown.</p>
                ) : (
                  data.language_usage.map((lang) => {
                    const max = Math.max(...data.language_usage.map((l) => l.translations), 1);
                    const pct = Math.round((lang.translations / max) * 100);
                    return (
                      <div key={lang.language_code} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-slate-800">{lang.language_name}</span>
                          <span className="text-xs text-slate-600">
                            {lang.translations} translations ·{" "}
                            {lang.avg_quality_pct !== null ? `${lang.avg_quality_pct}% avg quality` : "N/A"}
                          </span>
                        </div>
                        <Progress value={pct} barClassName="bg-gradient-to-r from-indigo-600 to-teal-500" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Recent Classroom Activity */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Recent Classroom Activity</CardTitle>
              </CardHeader>
              <CardContent>
                {data.recent_activity.length === 0 ? (
                  <p className="text-sm text-slate-500">No classroom translation activity yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.recent_activity.map((item) => (
                      <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">{item.source_preview}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Target: {item.target_language_name} · {item.input_type} · {formatDateShort(item.created_at)}
                          </p>
                        </div>
                        <QualityBadge status={item.status_badge} compact />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </AppShell>
  );
};
