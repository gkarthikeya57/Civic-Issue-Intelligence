"""
FastAPI ML Inference & Intelligence Service for Civic Issue Intelligence.
"""

from __future__ import annotations

import json
import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from src.duplicate_detection.detector import find_duplicate_candidates
from src.geospatial.hotspot_analyzer import analyze_hotspots

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("civic-ml-service")

BASE_DIR = Path(__file__).resolve().parents[2]
MODELS_DIR = BASE_DIR / "models"
REPORTS_DIR = BASE_DIR / "reports"


class ModelRegistry:
    parent_model: Any = None
    sub_model: Any = None
    label_mapping: dict[str, Any] = {}
    metadata: dict[str, Any] = {}
    loaded: bool = False


registry = ModelRegistry()


def load_artifacts() -> None:
    parent_path = MODELS_DIR / "parent_classifier.joblib"
    sub_path = MODELS_DIR / "subcategory_classifier.joblib"
    mapping_path = MODELS_DIR / "label_mapping.json"
    meta_path = MODELS_DIR / "model_metadata.json"

    if not (parent_path.exists() and sub_path.exists() and mapping_path.exists() and meta_path.exists()):
        logger.warning("ML model artifacts missing in %s", MODELS_DIR)
        registry.loaded = False
        return

    registry.parent_model = joblib.load(parent_path)
    registry.sub_model = joblib.load(sub_path)
    with open(mapping_path, "r", encoding="utf-8") as f:
        registry.label_mapping = json.load(f)
    with open(meta_path, "r", encoding="utf-8") as f:
        registry.metadata = json.load(f)
    registry.loaded = True
    logger.info("Loaded ML artifacts version=%s", registry.metadata.get("model_version"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_artifacts()
    yield


app = FastAPI(
    title="Civic Issue Intelligence ML Service",
    version="1.0.0",
    description="NLP classification, duplicate candidate detection, and geospatial hotspot intelligence.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)


class BatchPredictRequest(BaseModel):
    texts: list[str] = Field(..., min_length=1, max_length=100)


class CandidateItem(BaseModel):
    id: Any
    text: str
    latitude: float | None = None
    longitude: float | None = None
    category: str | None = None
    locality: str | None = None
    status: str | None = None


class DuplicateRequest(BaseModel):
    query_text: str = Field(..., min_length=1)
    query_lat: float | None = None
    query_lng: float | None = None
    query_category: str | None = None
    candidates: list[CandidateItem] = Field(default_factory=list)
    max_distance_meters: float = Field(default=1000.0, gt=0)
    min_score_threshold: float = Field(default=0.28, ge=0.0, le=1.0)
    top_k: int = Field(default=5, ge=1, le=20)


class HotspotRequest(BaseModel):
    records: list[dict[str, Any]] = Field(default_factory=list)
    eps_meters: float = Field(default=2000.0, gt=100)
    min_samples: int = Field(default=3, ge=2)
    is_synthetic: bool = False


def _predict_single(text: str) -> dict[str, Any]:
    if not registry.loaded:
        raise HTTPException(status_code=503, detail="ML model artifacts are not loaded.")

    cleaned = text.strip()
    if not cleaned:
        raise HTTPException(status_code=422, detail="Complaint text cannot be blank.")

    policy = registry.metadata.get("confidence_policy", {})
    high_thresh = float(policy.get("high_confidence_threshold", 0.65))
    review_thresh = float(policy.get("review_threshold", 0.40))

    parent_probs = registry.parent_model.predict_proba([cleaned])[0]
    parent_classes = list(registry.parent_model.classes_)
    sorted_idx = np.argsort(parent_probs)[::-1]

    top_idx = int(sorted_idx[0])
    top_parent = str(parent_classes[top_idx])
    top_conf = float(parent_probs[top_idx])

    top_alternatives = [
        {"category": str(parent_classes[i]), "score": round(float(parent_probs[i]), 4)}
        for i in sorted_idx[:3]
    ]

    # Subcategory prediction constrained to predicted parent category when possible
    sub_probs = registry.sub_model.predict_proba([cleaned])[0]
    sub_classes = list(registry.sub_model.classes_)
    allowed_subs = set(registry.label_mapping.get("category_to_subcategories", {}).get(top_parent, []))

    best_sub = None
    best_sub_prob = -1.0
    for sc, sp in zip(sub_classes, sub_probs):
        if (not allowed_subs or sc in allowed_subs) and float(sp) > best_sub_prob:
            best_sub = str(sc)
            best_sub_prob = float(sp)

    word_count = len(cleaned.split())
    needs_clarification = word_count < 4 or top_conf < review_thresh

    if top_conf < review_thresh:
        final_parent = registry.label_mapping.get("fallback_category", "OTHER_CIVIC_ISSUE")
        final_sub = registry.label_mapping.get("fallback_subcategory", "OUT_OF_SCOPE_OR_UNCLEAR")
        confidence_tier = "LOW_CONFIDENCE_FALLBACK"
        review_recommended = True
        in_scope = False
        explanation = (
            f"Prediction confidence ({top_conf:.2f}) is below abstention threshold ({review_thresh:.2f}). "
            "Referred to OTHER_CIVIC_ISSUE for administrator review."
        )
    elif top_conf < high_thresh or word_count < 4:
        final_parent = top_parent
        final_sub = best_sub or "GENERAL_CIVIC_INFRASTRUCTURE"
        confidence_tier = "MEDIUM_CONFIDENCE_REVIEW"
        review_recommended = True
        in_scope = final_parent != "OTHER_CIVIC_ISSUE"
        explanation = (
            f"Moderate confidence ({top_conf:.2f}) for {final_parent}. "
            "Administrator verification recommended."
        )
    else:
        final_parent = top_parent
        final_sub = best_sub or "GENERAL_CIVIC_INFRASTRUCTURE"
        confidence_tier = "HIGH_CONFIDENCE"
        review_recommended = final_parent == "OTHER_CIVIC_ISSUE"
        in_scope = final_sub != "OUT_OF_SCOPE_OR_UNCLEAR"
        explanation = f"High-confidence classification ({top_conf:.2f}) based on TF-IDF n-gram features."

    priority_map = registry.label_mapping.get("subcategory_default_priority", {})
    suggested_priority = priority_map.get(final_sub, "MEDIUM")

    return {
        "parent_category": final_parent,
        "subcategory": final_sub,
        "confidence": round(top_conf, 4),
        "subcategory_confidence": round(max(0.0, best_sub_prob), 4),
        "confidence_tier": confidence_tier,
        "review_recommended": review_recommended,
        "needs_clarification": needs_clarification,
        "in_scope": in_scope,
        "suggested_priority": suggested_priority,
        "model_version": registry.metadata.get("model_version", "unknown"),
        "model_name": registry.metadata.get("selected_parent_model", "unknown"),
        "top_alternatives": top_alternatives,
        "explanation": explanation,
    }


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "UP" if registry.loaded else "DEGRADED",
        "model_loaded": registry.loaded,
        "model_version": registry.metadata.get("model_version"),
    }


@app.get("/model/info")
def model_info() -> dict[str, Any]:
    if not registry.loaded:
        raise HTTPException(status_code=503, detail="ML model artifacts are not loaded.")
    return {
        "metadata": registry.metadata,
        "label_mapping": registry.label_mapping,
    }


@app.post("/predict")
def predict(req: PredictRequest) -> dict[str, Any]:
    return _predict_single(req.text)


@app.post("/predict/batch")
def predict_batch(req: BatchPredictRequest) -> dict[str, Any]:
    return {"predictions": [_predict_single(t) for t in req.texts]}


@app.post("/duplicates/candidates")
def duplicate_candidates(req: DuplicateRequest) -> dict[str, Any]:
    candidates_dicts = [c.model_dump() for c in req.candidates]
    results = find_duplicate_candidates(
        query_text=req.query_text,
        query_lat=req.query_lat,
        query_lng=req.query_lng,
        query_category=req.query_category,
        candidates=candidates_dicts,
        max_distance_meters=req.max_distance_meters,
        min_score_threshold=req.min_score_threshold,
        top_k=req.top_k,
    )
    return {
        "query_text": req.query_text,
        "candidate_count": len(results),
        "candidates": results,
    }


@app.post("/geospatial/hotspots")
def geospatial_hotspots(req: HotspotRequest) -> dict[str, Any]:
    return analyze_hotspots(
        records=req.records,
        eps_meters=req.eps_meters,
        min_samples=req.min_samples,
        is_synthetic=req.is_synthetic,
    )


def _read_report(filename: str) -> dict[str, Any]:
    path = REPORTS_DIR / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Report {filename} not found.")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


@app.get("/analytics/model")
def analytics_model() -> dict[str, Any]:
    return _read_report("model_evaluation_report.json")


@app.get("/analytics/dataset")
def analytics_dataset() -> dict[str, Any]:
    return {
        "dataset": _read_report("dataset_report.json"),
        "duplicate_evaluation": _read_report("duplicate_evaluation_report.json"),
        "geospatial_baseline": _read_report("geospatial_report.json"),
    }
