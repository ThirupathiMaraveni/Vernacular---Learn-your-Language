import React, { useEffect, useState } from "react";
import { BarChart3, CheckCheck, Flag, ShieldCheck, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, Progress } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/api";
import type { AnalyticsOverview } from "@/types";

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<AnalyticsOverview>("/api/analytics/overview")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load analytics."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Analytics & Quality Monitoring"
      subtitle="Live metrics computed directly from stored translations, quality assessments, and teacher reviews."
    >
      {error && <Alert variant="error">{error}</Alert>}

      {loading && <p className="text-sm text-slate-500">Computing database analytics...</p>}

      {!loading && data && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <Badge variant="violet">
              Scope: {data.scope === "all_platform" ? "School / Admin Platform View" : "Teacher Workspace View"}
            </Badge>
            <span className="text-xs text-slate-500">Classrooms: {data.total_classrooms}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5 flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Translations</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{data.total_translations_generated}</p>
                </div>
                <BarChart3 className="h-5 w-5 text-indigo-600" />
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
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5 flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Flagged-Output Rate</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{data.flagged_translation_pct}%</p>
                </div>
                <Flag className="h-5 w-5 text-amber-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5 flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Review Completion Rate
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{data.human_review_completion_rate}%</p>
                </div>
                <CheckCheck className="h-5 w-5 text-teal-600" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Quality Status Distribution */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Quality Status Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(["GREEN", "YELLOW", "RED", "UNAVAILABLE"] as const).map((status) => {
                  const count = data.status_distribution[status] || 0;
                  const pct =
                    data.total_translations_generated > 0
                      ? Math.round((count / data.total_translations_generated) * 100)
                      : 0;
                  const color =
                    status === "GREEN"
                      ? "bg-emerald-500"
                      : status === "YELLOW"
                        ? "bg-amber-500"
                        : status === "RED"
                          ? "bg-rose-500"
                          : "bg-slate-400";
                  return (
                    <div key={status} className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold">{status}</span>
                        <span className="text-slate-600">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <Progress value={pct} barClassName={color} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Language-wise Activity */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Language-Wise Translation Activity</CardTitle>
              </CardHeader>
              <CardContent>
                {data.language_usage.length === 0 ? (
                  <p className="text-sm text-slate-500">No translations recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs uppercase text-slate-500">
                          <th className="py-2 pr-4">Language</th>
                          <th className="py-2 pr-4">Translations</th>
                          <th className="py-2 pr-4">Flagged</th>
                          <th className="py-2">Avg Quality</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.language_usage.map((row) => (
                          <tr key={row.language_code}>
                            <td className="py-2.5 pr-4 font-semibold text-slate-900">{row.language_name}</td>
                            <td className="py-2.5 pr-4">{row.translations}</td>
                            <td className="py-2.5 pr-4">{row.flagged}</td>
                            <td className="py-2.5">
                              {row.avg_quality_pct !== null ? `${row.avg_quality_pct}%` : "Unavailable"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Performance Over Time */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                Translation Performance Over Time
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.performance_over_time.length === 0 ? (
                <p className="text-sm text-slate-500">No historical timeline data yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.performance_over_time.map((day) => (
                    <div key={day.date} className="grid items-center gap-3 sm:grid-cols-12 text-sm">
                      <span className="sm:col-span-2 font-medium text-slate-700">{day.date}</span>
                      <div className="sm:col-span-6">
                        <Progress
                          value={day.avg_quality_pct ?? 0}
                          barClassName="bg-gradient-to-r from-indigo-600 to-teal-500"
                        />
                      </div>
                      <span className="sm:col-span-4 text-xs text-slate-600">
                        {day.translations} translations · {day.flagged} flagged ·{" "}
                        {day.avg_quality_pct !== null ? `${day.avg_quality_pct}% avg quality` : "N/A"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
};
