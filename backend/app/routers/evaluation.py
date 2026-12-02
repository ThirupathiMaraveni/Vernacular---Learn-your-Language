"""Evaluation and Baseline Comparison routes (BLEU, chrF, Quality-Flag Precision, Human Adequacy)."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import EvaluationDataset, EvaluationResult, User
from app.schemas.api import (
    AdequacyRatingUpdateRequest,
    EvaluationDatasetCreateRequest,
    EvaluationRunRequest,
)
from app.services.evaluation_service import (
    evaluate_dataset_items,
    export_evaluation_csv,
    parse_uploaded_dataset_csv,
)

router = APIRouter(prefix="/api/evaluation", tags=["Evaluation"])


def _dataset_out(ds: EvaluationDataset) -> dict:
    return {
        "id": ds.id,
        "name": ds.name,
        "description": ds.description,
        "source_language": ds.source_language,
        "target_language": ds.target_language,
        "item_count": ds.item_count,
        "items": json.loads(ds.items_json),
        "created_at": ds.created_at,
    }


def _result_out(res: EvaluationResult, ds: EvaluationDataset | None = None) -> dict:
    return {
        "id": res.id,
        "dataset_id": res.dataset_id,
        "dataset_name": ds.name if ds else None,
        "source_language": ds.source_language if ds else None,
        "target_language": ds.target_language if ds else None,
        "baseline_provider": res.baseline_provider,
        "pipeline_provider": res.pipeline_provider,
        "baseline_bleu": res.baseline_bleu,
        "pipeline_bleu": res.pipeline_bleu,
        "baseline_chrf": res.baseline_chrf,
        "pipeline_chrf": res.pipeline_chrf,
        "quality_flag_precision": res.quality_flag_precision,
        "flagged_output_rate": res.flagged_output_rate,
        "avg_human_adequacy": res.avg_human_adequacy,
        "item_results": json.loads(res.item_results_json),
        "created_at": res.created_at,
    }


@router.get("/datasets")
def list_datasets(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    datasets = db.scalars(select(EvaluationDataset).order_by(desc(EvaluationDataset.created_at))).all()
    return [_dataset_out(ds) for ds in datasets]


@router.post("/datasets", status_code=status.HTTP_201_CREATED)
def create_dataset(
    payload: EvaluationDatasetCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = [item.model_dump() for item in payload.items]
    ds = EvaluationDataset(
        name=payload.name.strip(),
        description=payload.description.strip(),
        source_language=payload.source_language,
        target_language=payload.target_language,
        uploaded_by=current_user.id,
        item_count=len(items),
        items_json=json.dumps(items, ensure_ascii=False),
    )
    db.add(ds)
    db.commit()
    db.refresh(ds)
    return _dataset_out(ds)


@router.post("/datasets/upload", status_code=status.HTTP_201_CREATED)
async def upload_dataset_file(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: str = Form(default=""),
    source_language: str = Form(default="en"),
    target_language: str = Form(default="te"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    raw = (await file.read()).decode("utf-8", errors="replace")
    filename = (file.filename or "").lower()
    if filename.endswith(".json"):
        try:
            parsed = json.loads(raw)
            items = parsed if isinstance(parsed, list) else parsed.get("items", [])
        except Exception as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid JSON dataset: {exc}") from exc
    else:
        items = parse_uploaded_dataset_csv(raw)

    if not items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid evaluation rows found. Provide source_text and reference_text columns.",
        )

    ds = EvaluationDataset(
        name=name.strip(),
        description=description.strip(),
        source_language=source_language.strip().lower(),
        target_language=target_language.strip().lower(),
        uploaded_by=current_user.id,
        item_count=len(items),
        items_json=json.dumps(items, ensure_ascii=False),
    )
    db.add(ds)
    db.commit()
    db.refresh(ds)
    return _dataset_out(ds)


@router.post("/run", status_code=status.HTTP_201_CREATED)
def run_evaluation(
    payload: EvaluationRunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ds = db.get(EvaluationDataset, payload.dataset_id)
    if not ds:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evaluation dataset not found.")

    items = json.loads(ds.items_json)
    summary = evaluate_dataset_items(
        items=items,
        source_language=ds.source_language,
        target_language=ds.target_language,
        preferred_provider=payload.provider,
    )
    serialized_items = [
        {
            "source_text": r.source_text,
            "reference_text": r.reference_text,
            "baseline_translation": r.baseline_translation,
            "pipeline_translation": r.pipeline_translation,
            "baseline_bleu": r.baseline_bleu,
            "pipeline_bleu": r.pipeline_bleu,
            "baseline_chrf": r.baseline_chrf,
            "pipeline_chrf": r.pipeline_chrf,
            "is_flagged": r.is_flagged,
            "status_badge": r.status_badge,
            "quality_score": r.quality_score,
            "human_adequacy_rating": r.human_adequacy_rating,
            "genuinely_inadequate": r.genuinely_inadequate,
        }
        for r in summary.item_reports
    ]

    result = EvaluationResult(
        dataset_id=ds.id,
        run_by=current_user.id,
        baseline_provider=summary.baseline_provider,
        pipeline_provider=summary.pipeline_provider,
        baseline_bleu=summary.baseline_bleu,
        pipeline_bleu=summary.pipeline_bleu,
        baseline_chrf=summary.baseline_chrf,
        pipeline_chrf=summary.pipeline_chrf,
        quality_flag_precision=summary.quality_flag_precision,
        flagged_output_rate=summary.flagged_output_rate,
        avg_human_adequacy=summary.avg_human_adequacy,
        item_results_json=json.dumps(serialized_items, ensure_ascii=False),
    )
    db.add(result)
    db.commit()
    db.refresh(result)
    return _result_out(result, ds)


@router.get("/results")
def list_evaluation_results(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = db.scalars(select(EvaluationResult).order_by(desc(EvaluationResult.created_at))).all()
    out = []
    for r in rows:
        ds = db.get(EvaluationDataset, r.dataset_id)
        out.append(_result_out(r, ds))
    return out


@router.patch("/results/{result_id}/adequacy")
def update_item_adequacy(
    result_id: str,
    payload: AdequacyRatingUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = db.get(EvaluationResult, result_id)
    if not res:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evaluation result not found.")

    items = json.loads(res.item_results_json)
    if payload.item_index >= len(items):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Item index out of range.")

    items[payload.item_index]["human_adequacy_rating"] = payload.human_adequacy_rating
    inadequate = (
        payload.genuinely_inadequate
        if payload.genuinely_inadequate is not None
        else payload.human_adequacy_rating <= 3
    )
    items[payload.item_index]["genuinely_inadequate"] = inadequate

    # Recompute precision & adequacy averages from updated human labels
    ratings = [i["human_adequacy_rating"] for i in items if isinstance(i.get("human_adequacy_rating"), int)]
    flagged_labeled = [i for i in items if i.get("is_flagged") and i.get("genuinely_inadequate") is not None]
    true_pos = [i for i in flagged_labeled if i.get("genuinely_inadequate")]

    res.avg_human_adequacy = round(sum(ratings) / len(ratings), 2) if ratings else None
    res.quality_flag_precision = round((len(true_pos) / len(flagged_labeled)) * 100.0, 2) if flagged_labeled else None
    res.item_results_json = json.dumps(items, ensure_ascii=False)
    db.commit()
    db.refresh(res)
    ds = db.get(EvaluationDataset, res.dataset_id)
    return _result_out(res, ds)


@router.get("/results/{result_id}/export")
def export_evaluation_report(
    result_id: str,
    format: str = "csv",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = db.get(EvaluationResult, result_id)
    if not res:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evaluation result not found.")
    ds = db.get(EvaluationDataset, res.dataset_id)
    if format.lower() == "json":
        return _result_out(res, ds)
    csv_body = export_evaluation_csv(res, ds)
    return Response(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="vernacular-eval-{res.id[:8]}.csv"'},
    )
