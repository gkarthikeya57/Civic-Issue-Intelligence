# ML Methodology — Civic Issue Intelligence

## 1. Classification Pipeline
- **Input**: Raw `complaint_text` only. Identifiers (`sample_id`, `incident_id`), coordinates, and locality names are strictly excluded from classifier features to prevent target leakage.
- **Feature Engineering**:
  - Word TF-IDF n-grams `(1, 2)` with sublinear TF scaling.
  - Character word-boundary TF-IDF n-grams `(3, 5)` (`char_wb`) combined via `SimpleFeatureUnion` to capture morphological variations and spelling noise.
- **Models Compared**:
  1. `tfidf_word_logreg`: Word TF-IDF + L2-regularized Multinomial Logistic Regression (class-balanced).
  2. `tfidf_word_char_linear_svm`: Word+Char TF-IDF + One-vs-Rest L2-Hinge Linear SVM with temperature scaling.
  3. `tfidf_word_multinomial_nb`: Word TF-IDF + Laplace-smoothed Multinomial Naive Bayes.
- **Data Leakage Prevention**:
  - `GroupShuffleSplit` (75% train / 25% test) and 5-fold `GroupKFold` grouped strictly on `incident_id`, guaranteeing `0` overlapping incidents between train and test.
- **Confidence & Abstention Policy**:
  - `>= 0.65`: `HIGH_CONFIDENCE` (auto-recommend category).
  - `0.40 – 0.65`: `MEDIUM_CONFIDENCE_REVIEW` (suggest category, flag for administrator review).
  - `< 0.40` or `< 4` words: `LOW_CONFIDENCE_FALLBACK` -> `OTHER_CIVIC_ISSUE / OUT_OF_SCOPE_OR_UNCLEAR`.

## 2. Duplicate Complaint Detection
- **Stage 1 (Geographic Retrieval)**: Haversine distance filter (`<= 1000m` offline / `<= 1500m` live) when coordinates exist.
- **Stage 2 (Text Similarity)**: Weighted cosine similarity (`0.55 * word_tfidf + 0.45 * char_tfidf`).
- **Stage 3 (Scoring)**: `0.72 * text_sim + 0.18 * geo_proximity + 0.10 * same_category`.
- Never auto-merges; surfaces ranked candidates to administrators for explicit `CONFIRMED_DUPLICATE` or `REJECTED` decisions.

## 3. Geospatial Hotspot Intelligence
- **Algorithm**: Exact Haversine DBSCAN (`eps=2500m`, `min_samples=3`).
- **Safeguard**: Clusters are only emitted when `coordinate_records >= min_samples`, preventing statistically meaningless single-point hotspots.
