"""Unit tests for BLEU, chrF, Quality-Flag Precision, and Baseline vs Pipeline comparison."""

from app.services.evaluation_service import evaluate_dataset_items, parse_uploaded_dataset_csv


def test_real_bleu_and_chrf_baseline_vs_pipeline_comparison():
    items = [
        {
            "source_text": "Good morning, students!",
            "reference_text": "శుభోదయం పిల్లలూ!",
            "human_adequacy_rating": 5,
            "genuinely_inadequate": False,
        },
        {
            "source_text": "Fig. 1 shows water in a plant.",
            "reference_text": "చిత్రం 1 మొక్కలోని నీటిని చూపుతుంది.",
            "human_adequacy_rating": 2,
            "genuinely_inadequate": True,
        },
    ]
    summary = evaluate_dataset_items(items, source_language="en", target_language="te", preferred_provider="demo")
    assert summary.pipeline_bleu >= summary.baseline_bleu
    assert summary.pipeline_chrf >= summary.baseline_chrf
    assert summary.flagged_output_rate == 50.0
    assert summary.quality_flag_precision == 100.0
    assert summary.avg_human_adequacy == 3.5


def test_parse_uploaded_dataset_csv():
    csv_text = (
        "source_text,reference_text,human_adequacy_rating,genuinely_inadequate\n"
        '"Good morning, students!","సుప్రभात बच्चों!",5,false\n'
        '"Observe the cell.","कोशिका को देखें।",3,true\n'
    )
    parsed = parse_uploaded_dataset_csv(csv_text)
    assert len(parsed) == 2
    assert parsed[0]["human_adequacy_rating"] == 5
    assert parsed[1]["genuinely_inadequate"] is True
