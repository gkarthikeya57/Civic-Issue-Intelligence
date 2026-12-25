# Model Evaluation Report — Civic Issue Intelligence

All metrics below are computed from `ml/src/classification/train_and_evaluate.py` using **incident-aware `GroupShuffleSplit` (75/25 on `incident_id`, 0 group overlap)** and **5-fold `GroupKFold`** on the 345-sample (69-incident) synthetic Hyderabad dataset.

## Parent Category Classification Comparison

| Model | Test Accuracy | Test Macro-F1 | Test Weighted-F1 | 5-Fold CV Macro-F1 (Mean ± Std) |
|---|---:|---:|---:|---:|
| `tfidf_word_char_linear_svm` *(Selected)* | **0.8824** | **0.8758** | **0.8777** | **0.8507 ± 0.0831** |
| `tfidf_word_logreg` | 0.8471 | 0.8483 | 0.8502 | 0.8253 ± 0.0960 |
| `tfidf_word_multinomial_nb` | 0.8000 | 0.7938 | 0.7982 | 0.7048 ± 0.0813 |

## Subcategory Classification
- **Model**: `tfidf_word_char_logreg`
- **Test Accuracy**: `0.6235` | **Test Macro-F1**: `0.5174` (across 32 fine-grained subcategories with ~5–10 training samples per subcategory).

## Duplicate Detection (Offline Proxy Evaluation)
- **Precision**: `0.9899` | **Recall**: `0.9993` | **F1**: `0.9946` | **Recall@5**: `0.9993`
- **Limitation**: Uses synthetic `incident_id` groups as ground-truth proxy.

## Geospatial Baseline
- **DBSCAN (`eps=2500m`, `min_samples=3`)**: 9 clusters across 69 unique synthetic incident locations.
