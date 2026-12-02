"""Evaluation module: real BLEU & chrF via sacrebleu, Quality-Flag Precision, and Baseline comparison."""

from __future__ import annotations

import csv
import io
import json
from dataclasses import dataclass

import sacrebleu

from app.services.pipeline import run_translation_pipeline


@dataclass(frozen=True)
class EvaluationItemReport:
    source_text: str
    reference_text: str
    baseline_translation: str
    pipeline_translation: str
    baseline_bleu: float
    pipeline_bleu: float
    baseline_chrf: float
    pipeline_chrf: float
    is_flagged: bool
    status_badge: str
    quality_score: float | None
    human_adequacy_rating: int | None
    genuinely_inadequate: bool | None


@dataclass(frozen=True)
class EvaluationRunSummary:
    baseline_provider: str
    pipeline_provider: str
    baseline_bleu: float
    pipeline_bleu: float
    baseline_chrf: float
    pipeline_chrf: float
    quality_flag_precision: float | None
    flagged_output_rate: float
    avg_human_adequacy: float | None
    item_reports: list[EvaluationItemReport]


def _tokenize_option(target_lang: str) -> str:
    # intl tokenizer handles Unicode Indic scripts cleanly without splitting combining marks erroneously
    return "intl" if target_lang != "en" else "13a"


def evaluate_dataset_items(
    items: list[dict],
    source_language: str,
    target_language: str,
    preferred_provider: str | None = None,
) -> EvaluationRunSummary:
    """Compare Raw MT Baseline (no pedagogical preprocessing) vs Improved Translation Pipeline on identical items."""
    if not items:
        raise ValueError("Evaluation dataset contains no items.")

    refs: list[str] = []
    baseline_hyps: list[str] = []
    pipeline_hyps: list[str] = []
    item_reports: list[EvaluationItemReport] = []

    baseline_provider_name = ""
    pipeline_provider_name = ""

    flagged_count = 0
    flagged_with_label = 0
    true_positive_flags = 0
    adequacy_values: list[int] = []

    tokenize_mode = _tokenize_option(target_language)

    for item in items:
        src = str(item["source_text"]).strip()
        ref = str(item["reference_text"]).strip()
        adequacy = item.get("human_adequacy_rating")
        inadequate_flag = item.get("genuinely_inadequate")
        if inadequate_flag is None and isinstance(adequacy, (int, float)):
            inadequate_flag = adequacy <= 3

        # Raw MT baseline (pedagogical_mode=False -> raw text, no classroom abbreviation expansion)
        base_res = run_translation_pipeline(
            text=src,
            target_language=target_language,
            source_language=source_language,
            preferred_provider=preferred_provider,
            pedagogical_mode=False,
        )
        # Improved translation pipeline (pedagogical_mode=True -> normalization, abbreviation expansion, quality gating)
        pipe_res = run_translation_pipeline(
            text=src,
            target_language=target_language,
            source_language=source_language,
            preferred_provider=preferred_provider,
            pedagogical_mode=True,
        )

        baseline_provider_name = base_res.provider_name
        pipeline_provider_name = pipe_res.provider_name

        refs.append(ref)
        baseline_hyps.append(base_res.translated_text)
        pipeline_hyps.append(pipe_res.translated_text)

        base_sent_bleu = round(
            sacrebleu.sentence_bleu(base_res.translated_text, [ref], smooth_method="exp").score, 2
        )
        pipe_sent_bleu = round(
            sacrebleu.sentence_bleu(pipe_res.translated_text, [ref], smooth_method="exp").score, 2
        )
        base_sent_chrf = round(sacrebleu.sentence_chrf(base_res.translated_text, [ref]).score, 2)
        pipe_sent_chrf = round(sacrebleu.sentence_chrf(pipe_res.translated_text, [ref]).score, 2)

        is_flagged = pipe_res.quality.flagged_sentence_count > 0 or pipe_res.quality.status_badge in ("YELLOW", "RED")
        if is_flagged:
            flagged_count += 1
            if inadequate_flag is not None:
                flagged_with_label += 1
                if inadequate_flag:
                    true_positive_flags += 1

        if isinstance(adequacy, int):
            adequacy_values.append(adequacy)

        item_reports.append(
            EvaluationItemReport(
                source_text=src,
                reference_text=ref,
                baseline_translation=base_res.translated_text,
                pipeline_translation=pipe_res.translated_text,
                baseline_bleu=base_sent_bleu,
                pipeline_bleu=pipe_sent_bleu,
                baseline_chrf=base_sent_chrf,
                pipeline_chrf=pipe_sent_chrf,
                is_flagged=is_flagged,
                status_badge=pipe_res.quality.status_badge,
                quality_score=pipe_res.quality.overall_quality_score,
                human_adequacy_rating=adequacy if isinstance(adequacy, int) else None,
                genuinely_inadequate=bool(inadequate_flag) if inadequate_flag is not None else None,
            )
        )

    corpus_base_bleu = round(sacrebleu.corpus_bleu(baseline_hyps, [refs], tokenize=tokenize_mode).score, 2)
    corpus_pipe_bleu = round(sacrebleu.corpus_bleu(pipeline_hyps, [refs], tokenize=tokenize_mode).score, 2)
    corpus_base_chrf = round(sacrebleu.corpus_chrf(baseline_hyps, [refs]).score, 2)
    corpus_pipe_chrf = round(sacrebleu.corpus_chrf(pipeline_hyps, [refs]).score, 2)

    flagged_rate = round((flagged_count / len(items)) * 100.0, 2)
    flag_precision = (
        round((true_positive_flags / flagged_with_label) * 100.0, 2) if flagged_with_label > 0 else None
    )
    avg_adequacy = round(sum(adequacy_values) / len(adequacy_values), 2) if adequacy_values else None

    return EvaluationRunSummary(
        baseline_provider=f"{baseline_provider_name} (raw-baseline)",
        pipeline_provider=f"{pipeline_provider_name} (pedagogical-pipeline)",
        baseline_bleu=corpus_base_bleu,
        pipeline_bleu=corpus_pipe_bleu,
        baseline_chrf=corpus_base_chrf,
        pipeline_chrf=corpus_pipe_chrf,
        quality_flag_precision=flag_precision,
        flagged_output_rate=flagged_rate,
        avg_human_adequacy=avg_adequacy,
        item_reports=item_reports,
    )


def parse_uploaded_dataset_csv(content: str) -> list[dict]:
    """Parse CSV with columns: source_text, reference_text, [human_adequacy_rating], [genuinely_inadequate]."""
    reader = csv.DictReader(io.StringIO(content))
    items: list[dict] = []
    for row in reader:
        src = (row.get("source_text") or row.get("source") or "").strip()
        ref = (row.get("reference_text") or row.get("reference") or "").strip()
        if not src or not ref:
            continue
        item: dict = {"source_text": src, "reference_text": ref}
        raw_rating = (row.get("human_adequacy_rating") or "").strip()
        if raw_rating.isdigit():
            rating = int(raw_rating)
            if 1 <= rating <= 5:
                item["human_adequacy_rating"] = rating
        raw_inad = (row.get("genuinely_inadequate") or "").strip().lower()
        if raw_inad in ("true", "1", "yes"):
            item["genuinely_inadequate"] = True
        elif raw_inad in ("false", "0", "no"):
            item["genuinely_inadequate"] = False
        items.append(item)
    return items


def export_evaluation_csv(result_row, dataset_row) -> str:
    """Export evaluation result and per-sentence scores as CSV."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Dataset", dataset_row.name])
    writer.writerow(["Language Pair", f"{dataset_row.source_language} -> {dataset_row.target_language}"])
    writer.writerow(["Baseline BLEU", result_row.baseline_bleu, "Pipeline BLEU", result_row.pipeline_bleu])
    writer.writerow(["Baseline chrF", result_row.baseline_chrf, "Pipeline chrF", result_row.pipeline_chrf])
    writer.writerow(
        [
            "Quality-Flag Precision (%)",
            result_row.quality_flag_precision if result_row.quality_flag_precision is not None else "N/A",
            "Flagged-Output Rate (%)",
            result_row.flagged_output_rate,
        ]
    )
    writer.writerow([])
    writer.writerow(
        [
            "Source Text",
            "Reference Translation",
            "Raw MT Baseline",
            "Improved Pipeline",
            "Baseline BLEU",
            "Pipeline BLEU",
            "Baseline chrF",
            "Pipeline chrF",
            "Flagged",
            "Status Badge",
            "Quality Score",
            "Human Adequacy (1-5)",
        ]
    )
    for item in json.loads(result_row.item_results_json):
        writer.writerow(
            [
                item["source_text"],
                item["reference_text"],
                item["baseline_translation"],
                item["pipeline_translation"],
                item["baseline_bleu"],
                item["pipeline_bleu"],
                item["baseline_chrf"],
                item["pipeline_chrf"],
                item["is_flagged"],
                item["status_badge"],
                item["quality_score"] if item["quality_score"] is not None else "Unavailable",
                item.get("human_adequacy_rating") or "",
            ]
        )
    return output.getvalue()
