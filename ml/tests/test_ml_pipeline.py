"""
Automated tests for Civic Issue Intelligence ML pipeline and FastAPI service.
"""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from src.api.main import app, load_artifacts
from src.duplicate_detection.detector import find_duplicate_candidates

BASE_DIR = Path(__file__).resolve().parents[1]


def test_dataset_and_group_integrity():
    df = pd.read_csv(BASE_DIR / "data" / "processed" / "clean_complaints.csv")
    assert len(df) >= 300
    assert df["sample_id"].is_unique
    assert df["is_synthetic"].all()
    assert (df.groupby("incident_id")["parent_category"].nunique() == 1).all()


def test_model_artifacts_and_reports_exist():
    assert (BASE_DIR / "models" / "parent_classifier.joblib").exists()
    assert (BASE_DIR / "models" / "subcategory_classifier.joblib").exists()
    assert (BASE_DIR / "models" / "label_mapping.json").exists()
    assert (BASE_DIR / "models" / "model_metadata.json").exists()
    assert (BASE_DIR / "reports" / "model_evaluation_report.json").exists()
    assert (BASE_DIR / "reports" / "dataset_report.json").exists()
    assert (BASE_DIR / "reports" / "duplicate_evaluation_report.json").exists()
    assert (BASE_DIR / "reports" / "geospatial_report.json").exists()

    with open(BASE_DIR / "reports" / "model_evaluation_report.json", "r", encoding="utf-8") as f:
        rep = json.load(f)
    assert rep["split_summary"]["group_overlap"] == 0
    assert len(rep["model_comparison"]) == 3


def test_fastapi_predict_and_validation():
    load_artifacts()
    client = TestClient(app)

    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json()["model_loaded"] is True

    pred_res = client.post(
        "/predict",
        json={"text": "Deep pothole near Madhapur main road junction causing two-wheelers to skid."},
    )
    assert pred_res.status_code == 200
    data = pred_res.json()
    assert data["parent_category"] == "ROADS_AND_FOOTPATHS"
    assert data["subcategory"] == "POTHOLE"
    assert 0.0 <= data["confidence"] <= 1.0

    # Blank text should fail validation
    bad_res = client.post("/predict", json={"text": "   "})
    assert bad_res.status_code == 422


def test_duplicate_candidate_ranking():
    candidates = [
        {
            "id": 101,
            "text": "Deep pothole near Madhapur junction causing traffic slowdown.",
            "latitude": 17.4484,
            "longitude": 78.3916,
            "category": "ROADS_AND_FOOTPATHS",
            "locality": "Madhapur",
        },
        {
            "id": 102,
            "text": "Streetlight is flickering in Secunderabad.",
            "latitude": 17.4399,
            "longitude": 78.4983,
            "category": "STREETLIGHTS_AND_ELECTRICAL",
            "locality": "Secunderabad",
        },
    ]
    matches = find_duplicate_candidates(
        query_text="Huge pothole on Madhapur main road junction.",
        query_lat=17.4483,
        query_lng=78.3915,
        query_category="ROADS_AND_FOOTPATHS",
        candidates=candidates,
        max_distance_meters=1000.0,
        min_score_threshold=0.25,
    )
    assert len(matches) == 1
    assert matches[0]["candidate_id"] == 101
