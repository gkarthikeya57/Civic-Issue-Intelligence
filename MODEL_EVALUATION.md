# Model Evaluation Report — Civic Issue Intelligence

> **Source of truth:** Metrics in this document are transcribed from `ml/reports/model_evaluation_report.json`. Re-run the training/evaluation pipeline to regenerate the report; do not edit reported scores by hand.

## Evaluation Protocol

- **Dataset:** 345 explicitly synthetic complaint-text samples across 69 incident groups (five linguistic variations per group).
- **Labels:** Six core civic categories plus the `OTHER_CIVIC_ISSUE` fallback (seven classifier labels in total).
- **Held-out split:** Incident-aware `GroupShuffleSplit`, 75% train / 25% test: 260 training samples from 52 groups and 85 test samples from 17 groups.
- **Leakage check:** Zero incident-group overlap between training and test partitions.
- **Cross-validation:** Five-fold `GroupKFold`, grouped by `incident_id`.
- **Model input:** `complaint_text` only. Incident and sample identifiers are used for grouping or reporting, not as classifier features.

## Parent-Category Classification

| Model | Accuracy | Macro Precision | Macro Recall | Macro-F1 | Weighted Precision | Weighted Recall | Weighted-F1 | 5-Fold CV Macro-F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `tfidf_word_char_linear_svm` **(Selected)** | **0.8824** | **0.8878** | **0.9000** | **0.8758** | **0.9097** | **0.8824** | **0.8813** | **0.8507 ± 0.0831** |
| `tfidf_word_logreg` | 0.8471 | 0.8851 | 0.8714 | 0.8483 | 0.8962 | 0.8471 | 0.8409 | 0.8253 ± 0.0960 |
| `tfidf_word_multinomial_nb` | 0.8000 | 0.8539 | 0.8143 | 0.7938 | 0.8788 | 0.8000 | 0.7972 | 0.7048 ± 0.0813 |

The word + character TF-IDF Linear SVM was selected because it achieved the highest held-out group-aware Macro-F1 (0.8758) and the highest five-fold GroupKFold Macro-F1 (0.8507 mean).

## Fine-Grained Subcategory Classification

- **Model:** `tfidf_word_char_logreg`
- **Test accuracy:** 0.7647
- **Test Macro-F1:** 0.3367
- **Interpretation:** Fine-grained performance is substantially weaker because the 32 subcategories have limited representation (approximately 5–10 samples per subcategory). Treat these results as an indication of the current data limitation, not evidence of production-ready subcategory classification.

## Duplicate Detection — Offline Proxy Evaluation

| Metric | Result |
|---|---:|
| Precision | 0.9899 |
| Recall | 0.9993 |
| F1 | 0.9946 |
| Precision@5 | 0.9919 |
| Recall@5 | 0.9993 |
| Retrieval coverage | 1.0000 |

**Important limitation:** The offline evaluation uses synthetic `incident_id` groups as a proxy for duplicate ground truth. These values measure performance on the constructed synthetic scenarios; they do not establish real-world duplicate-detection performance on independently reported citizen complaints. Runtime suggestions remain candidates for administrator review and are never automatically merged.

## Geospatial Baseline

- **Algorithm:** Haversine DBSCAN.
- **Parameters:** `eps = 2500m`, `min_samples = 3`.
- **Synthetic baseline result:** 9 clusters across 69 unique synthetic incident locations.
- **Interpretation:** The result demonstrates the spatial-analysis pipeline on illustrative coordinates. It should not be interpreted as a measured hotspot map of actual Hyderabad civic incidents.

## Limitations and Reproducibility

- All training records and coordinates are synthetic; no verified municipal complaint dataset was available.
- The held-out set contains 85 samples from 17 incident groups. Reported results should be interpreted in the context of this small, synthetic evaluation.
- Synthetic text is cleaner and less multilingual/code-mixed than real citizen reports.
- The SVM's temperature-scaled scores are model confidence scores, not universally calibrated probabilities.
- The duplicate-detection metrics use incident-group membership as a proxy label and may overstate performance on real-world reports.
- The subcategory Macro-F1 highlights the need for substantially more labelled examples per fine-grained category.

## Regenerate the Results

From the repository root, run:

```powershell
cd ml
python -m pip install -r requirements.txt
python -m src.data_processing.build_dataset
python -m src.classification.train_and_evaluate
```

The generated JSON report under `ml/reports/model_evaluation_report.json` is the authoritative machine-readable record for the experiment.
