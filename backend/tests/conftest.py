"""Pytest fixtures using an isolated SQLite database per test session."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("TRANSLATION_PROVIDER", "demo")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-vernacular-pytest")

from app.core.database import Base, get_db  # noqa: E402
from app.main import create_app  # noqa: E402
from app.seed import seed_initial_data  # noqa: E402


@pytest.fixture()
def test_client(tmp_path):
    db_file = tmp_path / "test_vernacular.db"
    engine = create_engine(f"sqlite:///{db_file.as_posix()}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestingSessionLocal() as db:
        seed_initial_data(db)

    app = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client
