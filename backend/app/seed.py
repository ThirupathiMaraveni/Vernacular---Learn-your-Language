"""Seed initial sample classroom, lessons, and real parallel evaluation datasets if DB is empty."""

from __future__ import annotations

import json

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.entities import Classroom, EvaluationDataset, Lesson, User
from app.services.pipeline import persist_pipeline_result, run_translation_pipeline


def seed_initial_data(db: Session) -> None:
    """Idempotently populate initial teacher/admin demo credentials and starter datasets."""
    user_count = db.scalar(select(func.count(User.id))) or 0
    if user_count == 0:
        teacher = User(
            email="teacher@vernacular.edu",
            full_name="Ananya Rao",
            password_hash=hash_password("Teacher@123"),
            role="teacher",
            school_name="ZPHS Primary Model School",
            preferred_language="te",
        )
        admin = User(
            email="admin@vernacular.edu",
            full_name="Dr. Vikram Nair",
            password_hash=hash_password("Admin@1234"),
            role="admin",
            school_name="District Education Office",
            preferred_language="hi",
        )
        db.add_all([teacher, admin])
        db.flush()

        classroom = Classroom(
            teacher_id=teacher.id,
            name="Class 4 Science – Water & Nature",
            grade_level="Grade 4",
            subject="Environmental Science",
            teaching_language="en",
            target_language="te",
            description="Bilingual primary classroom translating science concepts into Telugu.",
        )
        db.add(classroom)
        db.flush()

        sample_lessons = [
            (
                "The Water Cycle",
                "Introducing evaporation, clouds, and rain for primary school learners.",
                "en",
                "te",
                "Good morning, students! Today we will learn about the water cycle. The sun heats water in rivers and oceans. Water vapor rises into the sky and forms clouds. When clouds become heavy, rain falls back to the earth.",
            ),
            (
                "How Plants Grow",
                "Basic needs of plants plus one flagged ambiguous term example for review practice.",
                "en",
                "hi",
                "Plants need sunlight, water, and air to grow. Observe the bark of the tree in Figure 1.",
            ),
        ]

        for title, desc, src_lang, tgt_lang, src_text in sample_lessons:
            lesson = Lesson(
                classroom_id=classroom.id,
                teacher_id=teacher.id,
                title=title,
                description=desc,
                source_language=src_lang,
                target_language=tgt_lang,
                source_text=src_text,
                translated_text="",
                status="draft",
            )
            db.add(lesson)
            db.flush()

            res = run_translation_pipeline(
                text=src_text,
                target_language=tgt_lang,
                source_language=src_lang,
                preferred_provider="demo",
                pedagogical_mode=True,
            )
            persist_pipeline_result(
                db=db,
                result=res,
                user_id=teacher.id,
                lesson_id=lesson.id,
                input_type="text",
            )

    dataset_count = db.scalar(select(func.count(EvaluationDataset.id))) or 0
    if dataset_count == 0:
        telugu_items = [
            {
                "source_text": "Good morning, students!",
                "reference_text": "శుభోదయం పిల్లలూ!",
                "human_adequacy_rating": 5,
                "genuinely_inadequate": False,
            },
            {
                "source_text": "Today we will learn about the water cycle.",
                "reference_text": "ఈరోజు మనం నీటి చక్రం గురించి నేర్చుకుంటాము.",
                "human_adequacy_rating": 5,
                "genuinely_inadequate": False,
            },
            {
                "source_text": "The sun heats water in rivers and oceans.",
                "reference_text": "సూర్యుడు నదులు మరియు సముద్రాలలోని నీటిని వేడి చేస్తాడు.",
                "human_adequacy_rating": 5,
                "genuinely_inadequate": False,
            },
            {
                "source_text": "Fig. 1 shows water in a plant.",
                "reference_text": "చిత్రం 1 మొక్కలోని నీటిని చూపుతుంది.",
                "human_adequacy_rating": 2,
                "genuinely_inadequate": True,
            },
            {
                "source_text": "Always wash your hands before eating food.",
                "reference_text": "భోజనం చేసే ముందు ఎల్లప్పుడూ మీ చేతులను కడుక్కోండి.",
                "human_adequacy_rating": 5,
                "genuinely_inadequate": False,
            },
        ]
        hindi_items = [
            {
                "source_text": "Good morning, students!",
                "reference_text": "सुप्रभात बच्चों!",
                "human_adequacy_rating": 5,
                "genuinely_inadequate": False,
            },
            {
                "source_text": "Plants need sunlight, water, and air to grow.",
                "reference_text": "पौधों को बढ़ने के लिए सूर्य के प्रकाश, पानी और हवा की आवश्यकता होती है।",
                "human_adequacy_rating": 5,
                "genuinely_inadequate": False,
            },
            {
                "source_text": "Q. 1: Water the plant near the school bank.",
                "reference_text": "प्रश्न 1: स्कूल के किनारे के पास पौधे को पानी दें।",
                "human_adequacy_rating": 2,
                "genuinely_inadequate": True,
            },
            {
                "source_text": "The earth revolves around the sun.",
                "reference_text": "पृथ्वी सूर्य के चारों ओर घूमती है।",
                "human_adequacy_rating": 5,
                "genuinely_inadequate": False,
            },
        ]
        db.add_all(
            [
                EvaluationDataset(
                    name="Primary Science EN→TE Benchmark (5 Sentences)",
                    description="Human-referenced primary science benchmark comparing Raw MT vs Pedagogical Pipeline.",
                    source_language="en",
                    target_language="te",
                    item_count=len(telugu_items),
                    items_json=json.dumps(telugu_items, ensure_ascii=False),
                ),
                EvaluationDataset(
                    name="Primary Classroom EN→HI Benchmark (4 Sentences)",
                    description="Human-referenced Hindi classroom corpus including abbreviation and polysemy cases.",
                    source_language="en",
                    target_language="hi",
                    item_count=len(hindi_items),
                    items_json=json.dumps(hindi_items, ensure_ascii=False),
                ),
            ]
        )
    db.commit()
