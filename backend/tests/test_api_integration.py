"""End-to-end API integration tests across auth, translation, classroom, review, analytics, and evaluation."""


def _auth_headers(client, email="teacher@vernacular.edu", password="Teacher@123"):
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_supported_languages(test_client):
    h = test_client.get("/health")
    assert h.status_code == 200
    langs = test_client.get(
        "/api/translations/languages",
        headers={"Origin": "https://vernacular-one.vercel.app"},
    )
    assert langs.status_code == 200
    assert langs.headers.get("access-control-allow-origin") == "https://vernacular-one.vercel.app"
    codes = {item["code"] for item in langs.json()["languages"]}
    assert {"en", "es", "fr", "te", "hi", "pa", "ta", "kn", "ml", "bn", "mr"}.issubset(codes)


def test_registration_login_forgot_and_reset_password_flow(test_client):
    reg = test_client.post(
        "/api/auth/register",
        json={
            "email": "new.teacher@school.org",
            "full_name": "Priya Sharma",
            "password": "StrongPassword!1",
            "school_name": "Sunrise Primary",
            "preferred_language": "hi",
            "role": "admin",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["role"] == "teacher"
    token = reg.json()["access_token"]

    me = test_client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "new.teacher@school.org"

    forgot = test_client.post("/api/auth/forgot-password", json={"email": "new.teacher@school.org"})
    assert forgot.status_code == 200
    reset_token = forgot.json()["dev_reset_token"]

    reset = test_client.post(
        "/api/auth/reset-password",
        json={
            "email": "new.teacher@school.org",
            "reset_token": reset_token,
            "new_password": "UpdatedPassword!2",
        },
    )
    assert reset.status_code == 200

    login_new = test_client.post(
        "/api/auth/login",
        json={"email": "new.teacher@school.org", "password": "UpdatedPassword!2"},
    )
    assert login_new.status_code == 200


def test_translate_flag_review_classroom_lesson_analytics_and_eval_workflow(test_client):
    headers = _auth_headers(test_client)

    # 1. Create a classroom
    cls_resp = test_client.post(
        "/api/classrooms",
        headers=headers,
        json={
            "name": "Grade 3 Nature Walk",
            "grade_level": "Grade 3",
            "subject": "Science",
            "teaching_language": "en",
            "target_language": "hi",
            "description": "Outdoor observation lesson",
        },
    )
    assert cls_resp.status_code == 201
    classroom_id = cls_resp.json()["id"]

    # 2. Create lesson with an ambiguous sentence ("bark") so it gets flagged
    lesson_resp = test_client.post(
        "/api/lessons",
        headers=headers,
        json={
            "classroom_id": classroom_id,
            "title": "Tree Parts",
            "description": "Observe bark and leaves",
            "source_language": "en",
            "target_language": "hi",
            "source_text": "Plants need sunlight, water, and air to grow. Observe the bark of the tree.",
            "auto_translate": True,
        },
    )
    assert lesson_resp.status_code == 201
    lesson = lesson_resp.json()
    assert lesson["latest_translation_id"] is not None
    assert lesson["flagged_count"] >= 1

    # 3. Inspect translation and approve/edit flagged sentence
    trans = test_client.get(f"/api/translations/{lesson['latest_translation_id']}", headers=headers)
    assert trans.status_code == 200
    flagged_sents = [s for s in trans.json()["sentences"] if s["is_flagged"]]
    assert len(flagged_sents) >= 1

    review = test_client.post(
        f"/api/translations/{lesson['latest_translation_id']}/review",
        headers=headers,
        json={
            "sentence_id": flagged_sents[0]["id"],
            "action": "edit",
            "edited_translation": "पेड़ की छाल को ध्यान से देखें।",
            "adequacy_rating": 5,
            "reviewer_notes": "Clarified bark as tree bark.",
        },
    )
    assert review.status_code == 200
    assert review.json()["quality"]["flagged_sentence_count"] == 0
    assert review.json()["quality"]["human_review_status"] == "completed"

    # 4. Reuse lesson & check analytics reflect real stored data
    reuse = test_client.post(f"/api/lessons/{lesson['id']}/reuse", headers=headers)
    assert reuse.status_code == 201

    analytics = test_client.get("/api/analytics/overview", headers=headers)
    assert analytics.status_code == 200
    assert analytics.json()["total_lessons_translated"] >= 3
    assert analytics.json()["total_translations_generated"] >= 3

    # 5. Run real BLEU/chrF evaluation on seeded dataset and export CSV
    datasets = test_client.get("/api/evaluation/datasets", headers=headers)
    assert datasets.status_code == 200
    ds_id = datasets.json()[0]["id"]

    eval_run = test_client.post("/api/evaluation/run", headers=headers, json={"dataset_id": ds_id})
    assert eval_run.status_code == 201
    eval_data = eval_run.json()
    assert eval_data["baseline_bleu"] >= 0
    assert eval_data["pipeline_chrf"] >= 0

    csv_export = test_client.get(f"/api/evaluation/results/{eval_data['id']}/export?format=csv", headers=headers)
    assert csv_export.status_code == 200
    assert "Baseline BLEU" in csv_export.text
