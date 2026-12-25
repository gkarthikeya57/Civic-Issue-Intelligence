"""
Hybrid Duplicate Complaint Detection & Offline Evaluation.

Architecture:
1. Geographic candidate retrieval (Haversine distance <= max_distance_meters)
   when coordinates are available.
2. Text similarity scoring using TF-IDF (word 1-2 + char_wb 3-5) cosine similarity.
3. Category compatibility boost / penalty.
4. Configurable thresholds & human-readable explanation.
5. Never auto-merges complaints; returns ranked candidates for admin review.
6. Offline evaluation uses `incident_id` as proxy ground truth (never used at runtime).
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from src.classification.ml_primitives import PureTfidfVectorizer, sparse_cosine_similarity

BASE_DIR = Path(__file__).resolve().parents[2]
PROCESSED_CSV = BASE_DIR / "data" / "processed" / "clean_complaints.csv"
REPORTS_DIR = BASE_DIR / "reports"

DEFAULT_MAX_DISTANCE_METERS = 1000.0
DEFAULT_MIN_SIMILARITY_THRESHOLD = 0.28
DEFAULT_HIGH_CONFIDENCE_THRESHOLD = 0.55


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def find_duplicate_candidates(
    query_text: str,
    query_lat: float | None,
    query_lng: float | None,
    query_category: str | None,
    candidates: list[dict[str, Any]],
    max_distance_meters: float = DEFAULT_MAX_DISTANCE_METERS,
    min_score_threshold: float = DEFAULT_MIN_SIMILARITY_THRESHOLD,
    top_k: int = 5,
) -> list[dict[str, Any]]:
    """
    Rank potential duplicate complaints from `candidates`.
    Each candidate dict may contain: id, text, latitude, longitude, category, locality, status.
    """
    if not query_text or not query_text.strip() or not candidates:
        return []

    # Step 1: Geographic candidate retrieval (when coordinates exist on both sides)
    geo_filtered: list[tuple[dict[str, Any], float | None]] = []
    for cand in candidates:
        c_lat = cand.get("latitude")
        c_lng = cand.get("longitude")
        if query_lat is not None and query_lng is not None and c_lat is not None and c_lng is not None:
            dist = haversine_meters(query_lat, query_lng, float(c_lat), float(c_lng))
            if dist <= max_distance_meters:
                geo_filtered.append((cand, round(dist, 1)))
        else:
            # No coordinates available on one or both: keep as text-only candidate
            geo_filtered.append((cand, None))

    if not geo_filtered:
        return []

    # Step 2: TF-IDF cosine similarity (word + char n-grams)
    corpus = [query_text.strip()] + [str(c[0].get("text", "")).strip() for c in geo_filtered]
    vec = PureTfidfVectorizer(analyzer="word", ngram_range=(1, 2), lowercase=True, sublinear_tf=True)
    char_vec = PureTfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), lowercase=True, sublinear_tf=True)

    word_mat = vec.fit(corpus).transform(corpus)
    char_mat = char_vec.fit(corpus).transform(corpus)
    word_sims = sparse_cosine_similarity(word_mat[0:1], word_mat[1:])
    char_sims = sparse_cosine_similarity(char_mat[0:1], char_mat[1:])

    results: list[dict[str, Any]] = []
    for idx, (cand, dist_m) in enumerate(geo_filtered):
        text_sim = 0.55 * float(word_sims[idx]) + 0.45 * float(char_sims[idx])
        c_cat = cand.get("category")
        same_category = bool(query_category and c_cat and query_category == c_cat)

        # Combine text similarity, geo proximity bonus, and category compatibility
        geo_score = 0.0
        if dist_m is not None:
            geo_score = max(0.0, 1.0 - (dist_m / max_distance_meters))

        cat_bonus = 0.10 if same_category else 0.0
        combined_score = min(1.0, 0.72 * text_sim + 0.18 * geo_score + cat_bonus)

        if combined_score >= min_score_threshold:
            reasons: list[str] = [f"Text similarity {text_sim:.2f}"]
            if dist_m is not None:
                reasons.append(f"{dist_m:.0f}m away")
            if same_category:
                reasons.append(f"matching category ({c_cat})")

            recommendation = (
                "STRONG_DUPLICATE_CANDIDATE"
                if combined_score >= DEFAULT_HIGH_CONFIDENCE_THRESHOLD
                else "REVIEW_RECOMMENDED"
            )
            results.append({
                "candidate_id": cand.get("id"),
                "similarity_score": round(combined_score, 4),
                "text_similarity": round(text_sim, 4),
                "distance_meters": dist_m,
                "matching_category": same_category,
                "candidate_category": c_cat,
                "candidate_locality": cand.get("locality"),
                "candidate_status": cand.get("status"),
                "explanation": "; ".join(reasons),
                "recommendation": recommendation,
            })

    results.sort(key=lambda r: r["similarity_score"], reverse=True)
    return results[:top_k]


def evaluate_duplicate_detection(
    max_distance_meters: float = DEFAULT_MAX_DISTANCE_METERS,
    min_score_threshold: float = DEFAULT_MIN_SIMILARITY_THRESHOLD,
    top_k: int = 5,
) -> dict[str, Any]:
    """
    Offline evaluation using `incident_id` as ground-truth duplicate proxy.
    """
    df = pd.read_csv(PROCESSED_CSV)
    records = df.to_dict(orient="records")

    tp = fp = fn = 0
    queries_with_true_dup_in_topk = 0
    total_queries = len(records)
    precision_at_k_list: list[float] = []
    recall_at_k_list: list[float] = []

    for i, q in enumerate(records):
        others = [
            {
                "id": r["sample_id"],
                "text": r["complaint_text"],
                "latitude": r["latitude"],
                "longitude": r["longitude"],
                "category": r["parent_category"],
                "locality": r["locality"],
                "incident_id": r["incident_id"],
            }
            for j, r in enumerate(records)
            if j != i
        ]
        true_dup_ids = {o["id"] for o in others if o["incident_id"] == q["incident_id"]}

        preds = find_duplicate_candidates(
            query_text=q["complaint_text"],
            query_lat=q["latitude"],
            query_lng=q["longitude"],
            query_category=q["parent_category"],
            candidates=others,
            max_distance_meters=max_distance_meters,
            min_score_threshold=min_score_threshold,
            top_k=top_k,
        )
        pred_ids = [p["candidate_id"] for p in preds]
        pred_set = set(pred_ids)

        hits = len(pred_set & true_dup_ids)
        tp += hits
        fp += len(pred_set - true_dup_ids)
        fn += len(true_dup_ids - pred_set)

        if hits > 0:
            queries_with_true_dup_in_topk += 1
        precision_at_k_list.append(hits / len(pred_ids) if pred_ids else 0.0)
        recall_at_k_list.append(hits / len(true_dup_ids) if true_dup_ids else 0.0)

    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0

    report = {
        "evaluation_type": "Offline Duplicate Candidate Retrieval",
        "ground_truth_proxy": "Synthetic incident_id groups (never used at runtime)",
        "limitation_note": (
            "Evaluated on synthetic linguistic variations of the same incident; "
            "real-world citizen duplicates may exhibit greater vocabulary variance."
        ),
        "config": {
            "max_distance_meters": max_distance_meters,
            "min_score_threshold": min_score_threshold,
            "top_k": top_k,
        },
        "total_queries": total_queries,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "precision_at_k": round(float(np.mean(precision_at_k_list)), 4),
        "recall_at_k": round(float(np.mean(recall_at_k_list)), 4),
        "candidate_retrieval_coverage": round(queries_with_true_dup_in_topk / total_queries, 4),
    }

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    with open(REPORTS_DIR / "duplicate_evaluation_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    return report


if __name__ == "__main__":
    rep = evaluate_duplicate_detection()
    print(f"Duplicate eval: P={rep['precision']}, R={rep['recall']}, F1={rep['f1']}, R@5={rep['recall_at_k']}")
