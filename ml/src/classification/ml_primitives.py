"""
Portable, App-Control-Safe ML Primitives built on NumPy and SciPy.

Implements:
- PureTfidfVectorizer (word & char_wb n-grams, sublinear_tf, L2 normalization)
- SimpleFeatureUnion & SimplePipeline
- ScipyLogisticRegression (L2-regularized multinomial logistic regression via L-BFGS-B)
- ScipyCalibratedLinearSVC (One-vs-Rest L2-hinge Linear SVM + temperature-scaled softmax)
- PureMultinomialNB (Laplace-smoothed Multinomial Naive Bayes)
- group_shuffle_split & group_kfold_splits (incident-aware splitting)
- compute_classification_metrics (accuracy, macro/weighted P/R/F1, confusion matrix)
- sparse_cosine_similarity & haversine_dbscan
"""

from __future__ import annotations

import math
import re
from collections import Counter
from typing import Any, Iterable

import numpy as np
from scipy import optimize, sparse

_WORD_RE = re.compile(r"(?u)\b\w\w+\b")


class PureTfidfVectorizer:
    """Sparse TF-IDF vectorizer supporting word and char_wb n-grams."""

    def __init__(
        self,
        analyzer: str = "word",
        ngram_range: tuple[int, int] = (1, 2),
        min_df: int = 1,
        max_df: float = 0.95,
        sublinear_tf: bool = True,
        lowercase: bool = True,
    ):
        self.analyzer = analyzer
        self.ngram_range = ngram_range
        self.min_df = min_df
        self.max_df = max_df
        self.sublinear_tf = sublinear_tf
        self.lowercase = lowercase
        self.vocabulary_: dict[str, int] = {}
        self.idf_: np.ndarray | None = None

    def _tokenize(self, text: str) -> list[str]:
        s = text.lower() if self.lowercase else text
        min_n, max_n = self.ngram_range
        tokens: list[str] = []
        if self.analyzer == "word":
            words = _WORD_RE.findall(s)
            for n in range(min_n, max_n + 1):
                if len(words) >= n:
                    tokens.extend(" ".join(words[i : i + n]) for i in range(len(words) - n + 1))
        elif self.analyzer == "char_wb":
            for w in _WORD_RE.findall(s):
                padded = f" {w} "
                for n in range(min_n, max_n + 1):
                    if len(padded) >= n:
                        tokens.extend(padded[i : i + n] for i in range(len(padded) - n + 1))
        else:
            raise ValueError(f"Unsupported analyzer: {self.analyzer}")
        return tokens

    def fit(self, raw_documents: Iterable[str], y: Any = None) -> "PureTfidfVectorizer":
        docs = list(raw_documents)
        n_docs = len(docs)
        df_counts: Counter[str] = Counter()
        for doc in docs:
            df_counts.update(set(self._tokenize(str(doc))))

        max_doc_count = int(self.max_df * n_docs) if isinstance(self.max_df, float) else int(self.max_df)
        kept = sorted(
            term
            for term, cnt in df_counts.items()
            if cnt >= self.min_df and cnt <= max_doc_count
        )
        self.vocabulary_ = {term: idx for idx, term in enumerate(kept)}
        idf = np.zeros(len(kept), dtype=np.float64)
        for term, idx in self.vocabulary_.items():
            idf[idx] = math.log((1.0 + n_docs) / (1.0 + df_counts[term])) + 1.0
        self.idf_ = idf
        return self

    def transform(self, raw_documents: Iterable[str]) -> sparse.csr_matrix:
        if self.idf_ is None:
            raise RuntimeError("Vectorizer must be fitted before calling transform.")
        docs = list(raw_documents)
        rows, cols, vals = [], [], []
        for r_idx, doc in enumerate(docs):
            counts = Counter(t for t in self._tokenize(str(doc)) if t in self.vocabulary_)
            if not counts:
                continue
            row_cols, row_vals = [], []
            for term, cnt in counts.items():
                c_idx = self.vocabulary_[term]
                tf = (1.0 + math.log(cnt)) if self.sublinear_tf else float(cnt)
                row_cols.append(c_idx)
                row_vals.append(tf * float(self.idf_[c_idx]))
            norm = math.sqrt(sum(v * v for v in row_vals)) or 1.0
            rows.extend([r_idx] * len(row_cols))
            cols.extend(row_cols)
            vals.extend(v / norm for v in row_vals)
        return sparse.csr_matrix((vals, (rows, cols)), shape=(len(docs), len(self.vocabulary_)), dtype=np.float64)

    def fit_transform(self, raw_documents: Iterable[str], y: Any = None) -> sparse.csr_matrix:
        return self.fit(raw_documents, y).transform(raw_documents)


class SimpleFeatureUnion:
    def __init__(self, transformer_list: list[tuple[str, Any]]):
        self.transformer_list = transformer_list

    def fit(self, X: Any, y: Any = None) -> "SimpleFeatureUnion":
        for _, tr in self.transformer_list:
            tr.fit(X, y)
        return self

    def transform(self, X: Any) -> sparse.csr_matrix:
        mats = [tr.transform(X) for _, tr in self.transformer_list]
        return sparse.hstack(mats, format="csr")

    def fit_transform(self, X: Any, y: Any = None) -> sparse.csr_matrix:
        self.fit(X, y)
        return self.transform(X)


class SimplePipeline:
    def __init__(self, steps: list[tuple[str, Any]]):
        self.steps = steps

    @property
    def classes_(self) -> np.ndarray:
        return self.steps[-1][1].classes_

    def fit(self, X: Any, y: Any) -> "SimplePipeline":
        cur = X
        for _, step in self.steps[:-1]:
            cur = step.fit_transform(cur, y)
        self.steps[-1][1].fit(cur, y)
        return self

    def _transform_features(self, X: Any) -> Any:
        cur = X
        for _, step in self.steps[:-1]:
            cur = step.transform(cur)
        return cur

    def predict(self, X: Any) -> np.ndarray:
        return self.steps[-1][1].predict(self._transform_features(X))

    def predict_proba(self, X: Any) -> np.ndarray:
        return self.steps[-1][1].predict_proba(self._transform_features(X))


class ScipyLogisticRegression:
    """L2-regularized Multinomial Logistic Regression via SciPy L-BFGS-B."""

    def __init__(self, C: float = 2.0, class_weight: str | None = "balanced", max_iter: int = 400):
        self.C = C
        self.class_weight = class_weight
        self.max_iter = max_iter
        self.classes_: np.ndarray = np.array([])
        self.coef_: np.ndarray = np.array([])
        self.intercept_: np.ndarray = np.array([])

    @staticmethod
    def _softmax(logits: np.ndarray) -> np.ndarray:
        shifted = logits - np.max(logits, axis=1, keepdims=True)
        exp_val = np.exp(shifted)
        return exp_val / np.sum(exp_val, axis=1, keepdims=True)

    def fit(self, X: Any, y: Iterable[Any]) -> "ScipyLogisticRegression":
        y_arr = np.asarray(list(y))
        self.classes_, y_idx = np.unique(y_arr, return_inverse=True)
        n_samples, n_features = X.shape
        n_classes = len(self.classes_)

        sample_weights = np.ones(n_samples, dtype=np.float64)
        if self.class_weight == "balanced":
            counts = np.bincount(y_idx)
            sample_weights = (n_samples / (n_classes * counts))[y_idx]

        Y_onehot = np.zeros((n_samples, n_classes), dtype=np.float64)
        Y_onehot[np.arange(n_samples), y_idx] = 1.0
        reg = 1.0 / (2.0 * self.C)

        def loss_and_grad(params: np.ndarray) -> tuple[float, np.ndarray]:
            W = params[: n_features * n_classes].reshape(n_features, n_classes)
            b = params[n_features * n_classes :]
            logits = X.dot(W) + b
            probs = self._softmax(logits)
            log_probs = np.log(np.clip(probs, 1e-12, 1.0))
            ce = -np.sum(sample_weights[:, None] * Y_onehot * log_probs) / n_samples
            loss = float(ce + reg * np.sum(W * W) / n_samples)

            diff = (probs - Y_onehot) * sample_weights[:, None] / n_samples
            grad_W = X.T.dot(diff) + (2.0 * reg / n_samples) * W
            grad_b = np.sum(diff, axis=0)
            return loss, np.concatenate([grad_W.ravel(), grad_b])

        init_params = np.zeros(n_features * n_classes + n_classes, dtype=np.float64)
        res = optimize.minimize(
            loss_and_grad,
            init_params,
            jac=True,
            method="L-BFGS-B",
            options={"maxiter": self.max_iter},
        )
        self.coef_ = res.x[: n_features * n_classes].reshape(n_features, n_classes)
        self.intercept_ = res.x[n_features * n_classes :]
        return self

    def predict_proba(self, X: Any) -> np.ndarray:
        return self._softmax(X.dot(self.coef_) + self.intercept_)

    def predict(self, X: Any) -> np.ndarray:
        return self.classes_[np.argmax(self.predict_proba(X), axis=1)]


class ScipyCalibratedLinearSVC:
    """One-vs-Rest L2-regularized Squared-Hinge Linear SVM + temperature scaling."""

    def __init__(self, C: float = 1.0, class_weight: str | None = "balanced", max_iter: int = 400):
        self.C = C
        self.class_weight = class_weight
        self.max_iter = max_iter
        self.classes_: np.ndarray = np.array([])
        self.coef_: np.ndarray = np.array([])
        self.intercept_: np.ndarray = np.array([])
        self.temperature_: float = 1.0

    def fit(self, X: Any, y: Iterable[Any]) -> "ScipyCalibratedLinearSVC":
        y_arr = np.asarray(list(y))
        self.classes_, y_idx = np.unique(y_arr, return_inverse=True)
        n_samples, n_features = X.shape
        n_classes = len(self.classes_)

        sample_weights = np.ones(n_samples, dtype=np.float64)
        if self.class_weight == "balanced":
            counts = np.bincount(y_idx)
            sample_weights = (n_samples / (n_classes * counts))[y_idx]

        self.coef_ = np.zeros((n_features, n_classes), dtype=np.float64)
        self.intercept_ = np.zeros(n_classes, dtype=np.float64)

        for c in range(n_classes):
            y_bin = np.where(y_idx == c, 1.0, -1.0)

            def svm_obj(params: np.ndarray) -> tuple[float, np.ndarray]:
                w = params[:n_features]
                b = params[n_features]
                scores = X.dot(w) + b
                margins = 1.0 - y_bin * scores
                active = margins > 0
                hinge_sq = np.where(active, margins, 0.0)
                loss = 0.5 * float(np.sum(w * w)) + self.C * float(np.sum(sample_weights * (hinge_sq ** 2)))
                grad_factor = -2.0 * self.C * sample_weights * hinge_sq * y_bin
                grad_w = w + X.T.dot(grad_factor)
                grad_b = float(np.sum(grad_factor))
                return loss, np.append(grad_w, grad_b)

            res = optimize.minimize(
                svm_obj,
                np.zeros(n_features + 1, dtype=np.float64),
                jac=True,
                method="L-BFGS-B",
                options={"maxiter": self.max_iter},
            )
            self.coef_[:, c] = res.x[:n_features]
            self.intercept_[c] = res.x[n_features]

        # Temperature scaling on decision margins
        margins = X.dot(self.coef_) + self.intercept_

        def nll(temp_arr: np.ndarray) -> float:
            t = max(0.05, float(temp_arr[0]))
            scaled = margins / t
            shifted = scaled - np.max(scaled, axis=1, keepdims=True)
            exp_v = np.exp(shifted)
            probs = exp_v / np.sum(exp_v, axis=1, keepdims=True)
            return float(-np.mean(np.log(np.clip(probs[np.arange(n_samples), y_idx], 1e-12, 1.0))))

        opt = optimize.minimize(nll, x0=np.array([1.0]), bounds=[(0.1, 10.0)], method="L-BFGS-B")
        self.temperature_ = float(opt.x[0])
        return self

    def predict_proba(self, X: Any) -> np.ndarray:
        margins = (X.dot(self.coef_) + self.intercept_) / self.temperature_
        shifted = margins - np.max(margins, axis=1, keepdims=True)
        exp_v = np.exp(shifted)
        return exp_v / np.sum(exp_v, axis=1, keepdims=True)

    def predict(self, X: Any) -> np.ndarray:
        return self.classes_[np.argmax(X.dot(self.coef_) + self.intercept_, axis=1)]


class PureMultinomialNB:
    """Laplace-smoothed Multinomial Naive Bayes for sparse TF-IDF matrices."""

    def __init__(self, alpha: float = 0.5):
        self.alpha = alpha
        self.classes_: np.ndarray = np.array([])
        self.class_log_prior_: np.ndarray = np.array([])
        self.feature_log_prob_: np.ndarray = np.array([])

    def fit(self, X: Any, y: Iterable[Any]) -> "PureMultinomialNB":
        y_arr = np.asarray(list(y))
        self.classes_, y_idx = np.unique(y_arr, return_inverse=True)
        n_classes = len(self.classes_)
        n_features = X.shape[1]

        counts = np.zeros((n_classes, n_features), dtype=np.float64)
        class_counts = np.bincount(y_idx)
        for c in range(n_classes):
            mask = y_idx == c
            counts[c, :] = np.asarray(X[mask].sum(axis=0)).ravel()

        smoothed = counts + self.alpha
        totals = smoothed.sum(axis=1, keepdims=True)
        self.feature_log_prob_ = np.log(smoothed / totals)
        self.class_log_prior_ = np.log(class_counts / len(y_arr))
        return self

    def predict_proba(self, X: Any) -> np.ndarray:
        jll = X.dot(self.feature_log_prob_.T) + self.class_log_prior_
        shifted = jll - np.max(jll, axis=1, keepdims=True)
        exp_v = np.exp(shifted)
        return exp_v / np.sum(exp_v, axis=1, keepdims=True)

    def predict(self, X: Any) -> np.ndarray:
        jll = X.dot(self.feature_log_prob_.T) + self.class_log_prior_
        return self.classes_[np.argmax(jll, axis=1)]


def group_shuffle_split(groups: Iterable[Any], test_size: float = 0.25, seed: int = 42) -> tuple[np.ndarray, np.ndarray]:
    grp_arr = np.asarray(list(groups))
    unique_groups = np.unique(grp_arr)
    rng = np.random.default_rng(seed)
    shuffled = rng.permutation(unique_groups)
    n_test_groups = max(1, int(round(len(unique_groups) * test_size)))
    test_groups = set(shuffled[:n_test_groups].tolist())
    test_mask = np.array([g in test_groups for g in grp_arr])
    return np.where(~test_mask)[0], np.where(test_mask)[0]


def group_kfold_splits(groups: Iterable[Any], n_splits: int = 5) -> list[tuple[np.ndarray, np.ndarray]]:
    grp_arr = np.asarray(list(groups))
    unique_groups = list(dict.fromkeys(grp_arr.tolist()))
    folds: list[set[Any]] = [set() for _ in range(n_splits)]
    for i, g in enumerate(unique_groups):
        folds[i % n_splits].add(g)
    splits: list[tuple[np.ndarray, np.ndarray]] = []
    for f_set in folds:
        val_mask = np.array([g in f_set for g in grp_arr])
        splits.append((np.where(~val_mask)[0], np.where(val_mask)[0]))
    return splits


def compute_classification_metrics(
    y_true: Iterable[str], y_pred: Iterable[str], labels: list[str]
) -> dict[str, Any]:
    yt = list(y_true)
    yp = list(y_pred)
    n = len(yt)
    acc = sum(1 for a, b in zip(yt, yp) if a == b) / n if n else 0.0

    label_to_idx = {l: i for i, l in enumerate(labels)}
    cm = np.zeros((len(labels), len(labels)), dtype=int)
    for a, b in zip(yt, yp):
        if a in label_to_idx and b in label_to_idx:
            cm[label_to_idx[a], label_to_idx[b]] += 1

    per_class: dict[str, dict[str, Any]] = {}
    precisions, recalls, f1s, supports = [], [], [], []
    for i, lbl in enumerate(labels):
        tp = int(cm[i, i])
        fp = int(np.sum(cm[:, i]) - tp)
        fn = int(np.sum(cm[i, :]) - tp)
        sup = int(np.sum(cm[i, :]))
        p = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        r = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * p * r / (p + r)) if (p + r) > 0 else 0.0
        per_class[lbl] = {
            "precision": round(p, 4),
            "recall": round(r, 4),
            "f1": round(f1, 4),
            "support": sup,
        }
        precisions.append(p)
        recalls.append(r)
        f1s.append(f1)
        supports.append(sup)

    total_sup = sum(supports) or 1
    return {
        "accuracy": round(acc, 4),
        "macro_precision": round(float(np.mean(precisions)), 4),
        "macro_recall": round(float(np.mean(recalls)), 4),
        "macro_f1": round(float(np.mean(f1s)), 4),
        "weighted_precision": round(sum(p * s for p, s in zip(precisions, supports)) / total_sup, 4),
        "weighted_recall": round(sum(r * s for r, s in zip(recalls, supports)) / total_sup, 4),
        "weighted_f1": round(sum(f * s for f, s in zip(f1s, supports)) / total_sup, 4),
        "confusion_matrix": cm.tolist(),
        "per_class_metrics": per_class,
    }


def sparse_cosine_similarity(query_vec: sparse.csr_matrix, matrix: sparse.csr_matrix) -> np.ndarray:
    """Exact cosine similarity for L2-normalized sparse TF-IDF matrices."""
    sim = query_vec.dot(matrix.T).toarray().flatten()
    return np.clip(sim, 0.0, 1.0)


def haversine_dbscan(coords_deg: np.ndarray, eps_meters: float, min_samples: int) -> np.ndarray:
    """Exact DBSCAN clustering using Haversine distance in meters."""
    n = len(coords_deg)
    labels = np.full(n, -1, dtype=int)
    if n == 0:
        return labels

    r = 6371000.0
    rad = np.radians(coords_deg)

    def region_query(idx: int) -> list[int]:
        lat1, lon1 = rad[idx]
        dlat = rad[:, 0] - lat1
        dlon = rad[:, 1] - lon1
        a = np.sin(dlat / 2.0) ** 2 + np.cos(lat1) * np.cos(rad[:, 0]) * np.sin(dlon / 2.0) ** 2
        dists = 2.0 * r * np.arctan2(np.sqrt(a), np.sqrt(np.clip(1.0 - a, 0.0, 1.0)))
        return np.where(dists <= eps_meters)[0].tolist()

    visited = np.zeros(n, dtype=bool)
    cluster_id = 0
    for i in range(n):
        if visited[i]:
            continue
        visited[i] = True
        neighbors = region_query(i)
        if len(neighbors) < min_samples:
            continue
        labels[i] = cluster_id
        queue = list(neighbors)
        q_idx = 0
        while q_idx < len(queue):
            nb = queue[q_idx]
            q_idx += 1
            if not visited[nb]:
                visited[nb] = True
                nb_neighbors = region_query(nb)
                if len(nb_neighbors) >= min_samples:
                    for x in nb_neighbors:
                        if x not in queue:
                            queue.append(x)
            if labels[nb] == -1:
                labels[nb] = cluster_id
        cluster_id += 1
    return labels
