import React, { useState } from "react";
import { Check, Edit3, Flag, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { QualityBadge } from "@/components/QualityBadge";
import { Badge } from "@/components/ui/badge";
import type { SentenceResult } from "@/types";

interface Props {
  sentences: SentenceResult[];
  canReview?: boolean;
  onReviewSentence?: (payload: {
    sentenceId: string;
    action: "approve" | "edit";
    editedTranslation?: string;
    adequacyRating?: number;
  }) => Promise<void>;
}

export const SentenceComparison: React.FC<Props> = ({ sentences, canReview = false, onReviewSentence }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [submitting, setSubmitting] = useState(false);

  const startEdit = (s: SentenceResult) => {
    setEditingId(s.id || String(s.sentence_index));
    setDraftText(s.final_translated_sentence);
    setRating(5);
  };

  const handleSave = async (s: SentenceResult) => {
    if (!s.id || !onReviewSentence) return;
    setSubmitting(true);
    try {
      await onReviewSentence({
        sentenceId: s.id,
        action: "edit",
        editedTranslation: draftText,
        adequacyRating: rating,
      });
      setEditingId(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (s: SentenceResult) => {
    if (!s.id || !onReviewSentence) return;
    setSubmitting(true);
    try {
      await onReviewSentence({
        sentenceId: s.id,
        action: "approve",
        adequacyRating: 5,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      {sentences.map((s) => {
        const key = s.id || String(s.sentence_index);
        const isEditing = editingId === key;
        const borderClass = s.is_flagged
          ? s.status_badge === "RED"
            ? "border-rose-300 bg-rose-50/40"
            : "border-amber-300 bg-amber-50/40"
          : "border-slate-200 bg-white";

        return (
          <div key={key} className={`rounded-2xl border p-4 transition-colors ${borderClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                  {s.sentence_index + 1}
                </span>
                <QualityBadge status={s.status_badge} compact />
                {s.is_flagged && (
                  <Badge variant="yellow">
                    <Flag className="h-3 w-3" /> Flagged for teacher review
                  </Badge>
                )}
                {s.review_status === "edited" && <Badge variant="blue">Teacher edited</Badge>}
                {s.review_status === "approved" && !s.is_flagged && <Badge variant="green">Approved</Badge>}
              </div>
              {s.quality_score !== null && (
                <span className="text-xs font-medium text-slate-500">
                  Quality: {Math.round(s.quality_score * 100)}%
                </span>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/70">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Original Sentence
                </p>
                <p className="text-base text-slate-900 leading-relaxed">{s.source_sentence}</p>
              </div>

              <div className="rounded-xl bg-white p-3.5 border border-slate-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 mb-1">
                  Mother-Tongue Translation
                </p>
                {isEditing ? (
                  <div className="space-y-3">
                    <Textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      className="min-h-[84px] text-base"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        Adequacy (1-5):
                        <select
                          value={rating}
                          onChange={(e) => setRating(Number(e.target.value))}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} / 5
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)} disabled={submitting}>
                          <X className="h-3.5 w-3.5" /> Cancel
                        </Button>
                        <Button size="sm" onClick={() => handleSave(s)} disabled={submitting}>
                          <Save className="h-3.5 w-3.5" /> Save &amp; Approve
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-base font-medium text-slate-900 leading-relaxed">
                    {s.final_translated_sentence}
                  </p>
                )}
              </div>
            </div>

            {s.uncertainty_reason && (
              <p className="mt-2.5 text-xs text-slate-600">
                <span className="font-semibold">Assessment note:</span> {s.uncertainty_reason}
              </p>
            )}

            {canReview && s.id && !isEditing && (
              <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-200/70 pt-3">
                <Button size="sm" variant="outline" onClick={() => startEdit(s)} disabled={submitting}>
                  <Edit3 className="h-3.5 w-3.5" /> Edit Translation
                </Button>
                {s.is_flagged && (
                  <Button size="sm" variant="teal" onClick={() => handleApprove(s)} disabled={submitting}>
                    <Check className="h-3.5 w-3.5" /> Approve As-Is
                  </Button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
