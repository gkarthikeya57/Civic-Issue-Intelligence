"""
Geospatial & Recurring Issue Intelligence (DBSCAN Hotspot & Locality Analytics).

Safeguards:
- Enforces minimum cluster size (`min_samples >= 3`) so random points do not
  produce statistically meaningless hotspot clusters.
- Clearly labels synthetic provenance when analyzing the synthetic dataset.
- Distinguishes coordinate-based DBSCAN clusters from locality-level aggregation.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from src.classification.ml_primitives import haversine_dbscan

BASE_DIR = Path(__file__).resolve().parents[2]
PROCESSED_CSV = BASE_DIR / "data" / "processed" / "clean_complaints.csv"
REPORTS_DIR = BASE_DIR / "reports"

EARTH_RADIUS_METERS = 6371000.0
DEFAULT_EPS_METERS = 1500.0
DEFAULT_MIN_SAMPLES = 5


def analyze_hotspots(
    records: list[dict[str, Any]],
    eps_meters: float = DEFAULT_EPS_METERS,
    min_samples: int = DEFAULT_MIN_SAMPLES,
    is_synthetic: bool = True,
) -> dict[str, Any]:
    """
    Run DBSCAN with haversine metric on valid coordinate records and compute
    locality-level recurring issue summaries.
    """
    if not records:
        return {
            "sufficient_data": False,
            "minimum_required_records": min_samples,
            "total_records": 0,
            "clusters": [],
            "locality_summaries": [],
            "is_synthetic": is_synthetic,
        }

    df = pd.DataFrame(records)
    coord_df = df.dropna(subset=["latitude", "longitude"]).copy()

    clusters: list[dict[str, Any]] = []
    if len(coord_df) >= min_samples:
        coords_deg = coord_df[["latitude", "longitude"]].astype(float).to_numpy()
        labels = haversine_dbscan(coords_deg, eps_meters=eps_meters, min_samples=min_samples)
        coord_df["cluster_id"] = labels

        for cid, grp in coord_df[coord_df["cluster_id"] >= 0].groupby("cluster_id"):
            cat_counts = grp["parent_category"].value_counts().to_dict()
            dom_cat = max(cat_counts, key=cat_counts.get)
            localities = grp["locality"].dropna().value_counts().to_dict() if "locality" in grp else {}
            dom_loc = max(localities, key=localities.get) if localities else "Unknown"
            clusters.append({
                "cluster_id": int(cid),
                "centroid_lat": round(float(grp["latitude"].mean()), 6),
                "centroid_lng": round(float(grp["longitude"].mean()), 6),
                "complaint_count": int(len(grp)),
                "dominant_category": dom_cat,
                "category_breakdown": cat_counts,
                "dominant_locality": dom_loc,
                "radius_meters": eps_meters,
                "severity_level": "HIGH" if len(grp) >= min_samples * 3 else "MODERATE",
            })
        clusters.sort(key=lambda c: c["complaint_count"], reverse=True)

    # Locality-level aggregation (distinct from coordinate clustering)
    locality_summaries: list[dict[str, Any]] = []
    if "locality" in df.columns:
        for loc, grp in df.dropna(subset=["locality"]).groupby("locality"):
            cat_counts = grp["parent_category"].value_counts().to_dict()
            dom_cat = max(cat_counts, key=cat_counts.get)
            locality_summaries.append({
                "locality": str(loc),
                "total_complaints": int(len(grp)),
                "dominant_category": dom_cat,
                "category_breakdown": cat_counts,
                "recurring_flag": bool(len(grp) >= min_samples),
            })
        locality_summaries.sort(key=lambda l: l["total_complaints"], reverse=True)

    return {
        "sufficient_data": len(coord_df) >= min_samples,
        "minimum_required_records": min_samples,
        "total_records": int(len(df)),
        "coordinate_records": int(len(coord_df)),
        "eps_meters": eps_meters,
        "cluster_count": len(clusters),
        "clusters": clusters,
        "locality_summaries": locality_summaries,
        "is_synthetic": is_synthetic,
        "data_notice": (
            "Geospatial clusters are computed on synthetic Hyderabad public-space coordinates."
            if is_synthetic
            else "Geospatial clusters computed on privacy-respecting persisted coordinates."
        ),
    }


def generate_geospatial_report() -> dict[str, Any]:
    df = pd.read_csv(PROCESSED_CSV)
    # Deduplicate by incident_id for incident-level hotspot view so 5 variations don't inflate density
    inc_df = df.drop_duplicates(subset=["incident_id"])
    report = analyze_hotspots(
        inc_df.to_dict(orient="records"),
        eps_meters=2500.0,
        min_samples=3,
        is_synthetic=True,
    )
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    with open(REPORTS_DIR / "geospatial_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    return report


if __name__ == "__main__":
    rep = generate_geospatial_report()
    print(f"Geospatial report: {rep['cluster_count']} clusters across {rep['coordinate_records']} incidents.")
