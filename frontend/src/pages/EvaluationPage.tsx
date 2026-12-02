import React, { useEffect, useState } from "react";
import { Download, FlaskConical, PlayCircle, Upload } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Alert, Progress } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { QualityBadge } from "@/components/QualityBadge";
import { DEFAULT_LANGUAGES } from "@/lib/languages";
import { apiDownload, apiRequest } from "@/lib/api";
import type { EvaluationDataset, EvaluationResult } from "@/types";

export const EvaluationPage: React.FC = () => {
  const [datasets, setDatasets] = useState<EvaluationDataset[]>([]);
  const [results, setResults] = useState<EvaluationResult[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [activeResult, setActiveResult] = useState<EvaluationResult | null>(null);

  // Dataset Upload state
  const [uploadName, setUploadName] = useState("");
  const [uploadTargetLang, setUploadTargetLang] = useState("te");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [running, setRunning] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [dsList, resList] = await Promise.all([
        apiRequest<EvaluationDataset[]>("/api/evaluation/datasets"),
        apiRequest<EvaluationResult[]>("/api/evaluation/results"),
      ]);
      setDatasets(dsList);
      setResults(resList);
      if (dsList.length > 0 && !selectedDatasetId) {
        setSelectedDatasetId(dsList[0].id);
      }
      if (resList.length > 0 && !activeResult) {
        setActiveResult(resList[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load evaluation data.");
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRunEvaluation = async () => {
    if (!selectedDatasetId) return;
    setRunning(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<EvaluationResult>("/api/evaluation/run", {
        method: "POST",
        body: JSON.stringify({ dataset_id: selectedDatasetId }),
      });
      setResults((prev) => [res, ...prev]);
      setActiveResult(res);
      setNotice("Evaluation completed using real sacrebleu BLEU and chrF against human reference translations.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setRunning(false);
    }
  };

  const handleUploadDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadName.trim()) {
      setError("Provide a dataset name and select a CSV or JSON file.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("name", uploadName);
      form.append("source_language", "en");
      form.append("target_language", uploadTargetLang);
      const created = await apiRequest<EvaluationDataset>("/api/evaluation/datasets/upload", {
        method: "POST",
        body: form,
      });
      setDatasets((prev) => [created, ...prev]);
      setSelectedDatasetId(created.id);
      setUploadName("");
      setUploadFile(null);
      setNotice(`Uploaded "${created.name}" (${created.item_count} sentence pairs).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dataset upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleRateAdequacy = async (itemIndex: number, rating: number) => {
    if (!activeResult) return;
    try {
      const updated = await apiRequest<EvaluationResult>(`/api/evaluation/results/${activeResult.id}/adequacy`, {
        method: "PATCH",
        body: JSON.stringify({ item_index: itemIndex, human_adequacy_rating: rating }),
      });
      setActiveResult(updated);
      setResults((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setNotice("Updated human adequacy rating and recomputed Quality-Flag Precision.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rating.");
    }
  };

  const handleExport = async (format: "csv" | "json") => {
    if (!activeResult) return;
    const blob = await apiDownload(`/api/evaluation/results/${activeResult.id}/export?format=${format}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vernacular-evaluation-${activeResult.id.slice(0, 8)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Evaluation & Baseline Comparison"
      subtitle="Calculate real BLEU and chrF scores against human reference translations and compare Raw MT Baseline vs Improved Pipeline."
    >
      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Run Evaluation */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="h-4 w-4 text-indigo-600" />
              Run Benchmark Comparison
            </CardTitle>
            <CardDescription>
              Evaluates Raw MT Baseline vs Pedagogical Pipeline on identical human-referenced sentences.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Select Reference Dataset
              </label>
              <Select value={selectedDatasetId} onChange={(e) => setSelectedDatasetId(e.target.value)}>
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.name} ({ds.item_count} pairs · {ds.source_language.toUpperCase()}→{ds.target_language.toUpperCase()})
                  </option>
                ))}
              </Select>
            </div>
            <Button onClick={handleRunEvaluation} disabled={running || !selectedDatasetId} className="w-full" size="lg">
              <PlayCircle className="h-4 w-4" />
              {running ? "Calculating BLEU & chrF..." : "Run Evaluation Comparison"}
            </Button>
          </CardContent>
        </Card>

        {/* Upload Dataset */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Upload className="h-4 w-4 text-teal-600" />
              Upload Reference Evaluation Dataset
            </CardTitle>
            <CardDescription>
              CSV or JSON with <code>source_text</code> and <code>reference_text</code> columns.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUploadDataset} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  required
                  placeholder="Dataset name"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                />
                <Select value={uploadTargetLang} onChange={(e) => setUploadTargetLang(e.target.value)}>
                  {DEFAULT_LANGUAGES.filter((l) => l.code !== "en").map((l) => (
                    <option key={l.code} value={l.code}>
                      Target: {l.name}
                    </option>
                  ))}
                </Select>
              </div>
              <input
                type="file"
                accept=".csv,.json"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
              />
              <Button type="submit" variant="outline" disabled={uploading} className="w-full">
                {uploading ? "Uploading..." : "Upload Dataset"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Previous Runs selector */}
      {results.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Evaluation Runs:</span>
            {results.slice(0, 5).map((r) => (
              <Button
                key={r.id}
                size="sm"
                variant={activeResult?.id === r.id ? "default" : "outline"}
                onClick={() => setActiveResult(r)}
              >
                {r.dataset_name || r.id.slice(0, 8)}
              </Button>
            ))}
          </div>
          {activeResult && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => handleExport("csv")}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleExport("json")}>
                <Download className="h-3.5 w-3.5" /> Export JSON
              </Button>
            </div>
          )}
        </div>
      )}

      {activeResult && (
        <div className="space-y-6">
          {/* Mandatory 5 Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">BLEU Score (Baseline vs Pipeline)</p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">
                  {activeResult.baseline_bleu} →{" "}
                  <span className="text-indigo-600">{activeResult.pipeline_bleu}</span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">chrF Score (Baseline vs Pipeline)</p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">
                  {activeResult.baseline_chrf} →{" "}
                  <span className="text-teal-600">{activeResult.pipeline_chrf}</span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">Quality-Flag Precision</p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">
                  {activeResult.quality_flag_precision !== null ? `${activeResult.quality_flag_precision}%` : "N/A"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">Flagged-Output Rate</p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">{activeResult.flagged_output_rate}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-slate-500">Human Adequacy (1–5)</p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">
                  {activeResult.avg_human_adequacy !== null ? `${activeResult.avg_human_adequacy} / 5` : "Unrated"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Visual Baseline vs Pipeline Comparison */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Raw MT Baseline vs Improved Translation Pipeline</CardTitle>
              <CardDescription>
                {activeResult.baseline_provider} compared against {activeResult.pipeline_provider}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Raw MT Baseline BLEU ({activeResult.baseline_bleu})</span>
                  <span>Pipeline BLEU ({activeResult.pipeline_bleu})</span>
                </div>
                <Progress value={Math.min(100, activeResult.baseline_bleu)} barClassName="bg-slate-400" />
                <Progress value={Math.min(100, activeResult.pipeline_bleu)} barClassName="bg-indigo-600" />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Raw MT Baseline chrF ({activeResult.baseline_chrf})</span>
                  <span>Pipeline chrF ({activeResult.pipeline_chrf})</span>
                </div>
                <Progress value={Math.min(100, activeResult.baseline_chrf)} barClassName="bg-slate-400" />
                <Progress value={Math.min(100, activeResult.pipeline_chrf)} barClassName="bg-teal-600" />
              </div>
            </CardContent>
          </Card>

          {/* Per-item inspection & Human Adequacy Rating */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sentence-Level Comparison &amp; Human Adequacy Rating</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeResult.item_results.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="slate">#{idx + 1}</Badge>
                      <QualityBadge status={item.status_badge} compact />
                      <span className="text-xs text-slate-600">
                        BLEU: {item.baseline_bleu} → <strong>{item.pipeline_bleu}</strong> · chrF: {item.baseline_chrf} →{" "}
                        <strong>{item.pipeline_chrf}</strong>
                      </span>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      Human Adequacy:
                      <select
                        value={item.human_adequacy_rating ?? ""}
                        onChange={(e) => handleRateAdequacy(idx, Number(e.target.value))}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      >
                        <option value="" disabled>
                          Rate (1-5)
                        </option>
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} / 5
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="text-sm font-medium text-slate-900">Source: {item.source_text}</p>
                  <div className="grid gap-2 sm:grid-cols-3 text-xs">
                    <div className="rounded-lg bg-slate-50 p-2.5 border">
                      <p className="font-semibold text-slate-500">Human Reference</p>
                      <p className="mt-1 text-slate-900">{item.reference_text}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5 border">
                      <p className="font-semibold text-slate-500">Raw MT Baseline</p>
                      <p className="mt-1 text-slate-800">{item.baseline_translation}</p>
                    </div>
                    <div className="rounded-lg bg-indigo-50/60 p-2.5 border border-indigo-200">
                      <p className="font-semibold text-indigo-700">Improved Pipeline</p>
                      <p className="mt-1 text-slate-900">{item.pipeline_translation}</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
};
