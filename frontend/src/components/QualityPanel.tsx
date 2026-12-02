import React from "react";
import { AlertCircle, CheckCheck, Info, ShieldCheck } from "lucide-react";
import { Alert, Progress } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QualityBadge } from "@/components/QualityBadge";
import { formatPct } from "@/lib/utils";
import type { QualityAssessment } from "@/types";

export const QualityPanel: React.FC<{ quality: QualityAssessment }> = ({ quality }) => {
  const pct =
    quality.assessment_available && quality.overall_quality_score !== null
      ? Math.round(quality.overall_quality_score * 100)
      : 0;

  const barColor =
    quality.status_badge === "GREEN"
      ? "bg-emerald-500"
      : quality.status_badge === "YELLOW"
        ? "bg-amber-500"
        : quality.status_badge === "RED"
          ? "bg-rose-500"
          : "bg-slate-400";

  return (
    <Card className="border-slate-200/90">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <CardTitle className="text-base">Translation Quality &amp; Safety Assessment</CardTitle>
          </div>
          <QualityBadge status={quality.status_badge} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!quality.assessment_available ? (
          <Alert variant="warning" className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Quality assessment unavailable</p>
              <p className="mt-0.5 text-xs opacity-90">
                {quality.unavailable_reason ||
                  "Reliable automated signals could not be computed for this input. Please verify manually."}
              </p>
            </div>
          </Alert>
        ) : (
          <>
            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-medium text-slate-700">{quality.status_summary}</span>
                <span className="font-bold text-slate-900">{pct}%</span>
              </div>
              <Progress value={pct} barClassName={barColor} />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium text-slate-500">Overall Quality</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatPct(quality.overall_quality_score)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium text-slate-500">Model Confidence</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatPct(quality.model_confidence_score)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium text-slate-500">Flagged Sentences</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {quality.flagged_sentence_count} / {quality.total_sentence_count}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium text-slate-500">Human Review</p>
                <div className="mt-1.5">
                  <Badge
                    variant={
                      quality.human_review_status === "completed"
                        ? "green"
                        : quality.human_review_status === "pending"
                          ? "yellow"
                          : "slate"
                    }
                  >
                    {quality.human_review_status === "completed" && <CheckCheck className="h-3 w-3" />}
                    {quality.human_review_status.replace("_", " ")}
                  </Badge>
                </div>
              </div>
            </div>

            {quality.ambiguous_expressions.length > 0 && (
              <Alert variant="warning">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div className="space-y-1">
                    <p className="font-semibold">Potentially ambiguous classroom terms detected</p>
                    <ul className="list-disc pl-4 text-xs space-y-0.5">
                      {quality.ambiguous_expressions.map((item) => (
                        <li key={item.term}>
                          <span className="font-semibold">&ldquo;{item.term}&rdquo;</span>: {item.explanation}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Alert>
            )}

            <p className="text-xs text-slate-500">
              Note: Model confidence alone never guarantees accuracy. Vernacular combines target script verification,
              numeric preservation, length consistency, and ambiguity checks.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
};
