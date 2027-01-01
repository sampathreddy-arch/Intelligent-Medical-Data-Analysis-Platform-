"""Synthetic 60×7 medical dataset generator, CSV ingestion, preprocessing, and statistics."""

from __future__ import annotations

import csv
import io
import math
import random
from typing import Any, Dict, List, Optional

from .primitives import clean_float, round_matrix, round_vector, validate_finite_number

FEATURE_METADATA = [
    {"key": "Age", "label": "Age", "unit": "yrs", "description": "Patient chronological age"},
    {"key": "Systolic_BP", "label": "Systolic BP", "unit": "mmHg", "description": "Peak arterial systolic pressure"},
    {"key": "Diastolic_BP", "label": "Diastolic BP", "unit": "mmHg", "description": "Resting arterial diastolic pressure"},
    {"key": "Heart_Rate", "label": "Heart Rate", "unit": "bpm", "description": "Resting cardiac pulse rate"},
    {"key": "Fasting_Glucose", "label": "Fasting Glucose", "unit": "mg/dL", "description": "Fasting plasma glucose concentration"},
    {"key": "BMI", "label": "BMI", "unit": "kg/m²", "description": "Body mass index"},
    {"key": "Total_Cholesterol", "label": "Cholesterol", "unit": "mg/dL", "description": "Total serum cholesterol"},
]

DEFAULT_FEATURES = [f["key"] for f in FEATURE_METADATA]


def generate_synthetic_cohort(n_patients: int = 60, seed: int = 2027) -> Dict[str, Any]:
    """Generate a reproducible 60×7 synthetic educational medical cohort with realistic correlations.

    Note: Strictly synthetic mathematical demonstration data — not clinical records.
    """
    rng = random.Random(seed)
    rows: List[Dict[str, Any]] = []

    for i in range(n_patients):
        # Latent physiological factors so PCA / SVD / Correlation heatmaps reveal genuine low-rank structure
        age_latent = rng.gauss(0.0, 1.0)
        metabolic_latent = rng.gauss(0.0, 1.0)
        cardio_latent = rng.gauss(0.0, 1.0)

        age = max(21.0, min(79.0, 48.0 + 14.5 * age_latent + rng.gauss(0, 3.0)))
        bmi = max(17.5, min(39.5, 26.2 + 4.3 * metabolic_latent + 1.1 * age_latent + rng.gauss(0, 1.1)))
        systolic = max(96.0, min(176.0, 124.0 + 11.2 * age_latent + 6.4 * metabolic_latent + 5.1 * cardio_latent + rng.gauss(0, 3.5)))
        diastolic = max(60.0, min(108.0, 78.0 + 5.8 * age_latent + 4.1 * metabolic_latent + 3.2 * cardio_latent + rng.gauss(0, 2.4)))
        heart_rate = max(52.0, min(106.0, 72.0 + 6.8 * cardio_latent + 3.1 * metabolic_latent + rng.gauss(0, 3.2)))
        glucose = max(72.0, min(182.0, 99.0 + 16.5 * metabolic_latent + 5.5 * age_latent + rng.gauss(0, 5.2)))
        cholesterol = max(135.0, min(288.0, 196.0 + 21.0 * metabolic_latent + 14.0 * age_latent + rng.gauss(0, 8.5)))

        rows.append({
            "Patient_ID": f"PT-{i + 1:03d}",
            "Age": round(age, 1),
            "Systolic_BP": round(systolic, 1),
            "Diastolic_BP": round(diastolic, 1),
            "Heart_Rate": round(heart_rate, 1),
            "Fasting_Glucose": round(glucose, 1),
            "BMI": round(bmi, 1),
            "Total_Cholesterol": round(cholesterol, 1),
        })

    return {
        "name": "MEDIATRIX Synthetic Cohort (60 × 7)",
        "is_synthetic": True,
        "seed": seed,
        "features": DEFAULT_FEATURES,
        "feature_metadata": FEATURE_METADATA,
        "records": rows,
        "missing_values": {f: 0 for f in DEFAULT_FEATURES},
        "total_missing": 0,
    }


def parse_csv_dataset(csv_text: str, max_rows: int = 1000, max_cols: int = 20) -> Dict[str, Any]:
    """Parse uploaded CSV content, detect numerical features, and validate missing values."""
    if not isinstance(csv_text, str) or not csv_text.strip():
        raise ValueError("CSV content is empty.")
    if len(csv_text) > 1_500_000:
        raise ValueError("CSV file exceeds maximum size limit (1.5 MB).")

    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    if not reader.fieldnames:
        raise ValueError("CSV header row is missing.")

    headers = [h.strip() for h in reader.fieldnames if h and h.strip()]
    if len(headers) > max_cols + 4:
        raise ValueError(f"CSV has too many columns ({len(headers)}); maximum allowed is {max_cols + 4}.")

    raw_rows: List[Dict[str, str]] = []
    for idx, row in enumerate(reader):
        if idx >= max_rows:
            break
        cleaned = {k.strip(): (v.strip() if v is not None else "") for k, v in row.items() if k and k.strip()}
        raw_rows.append(cleaned)

    if len(raw_rows) < 2:
        raise ValueError("CSV must contain at least 2 patient rows for matrix analysis.")

    # Detect ID column and numerical columns
    id_col: Optional[str] = None
    numeric_cols: List[str] = []
    missing_counts: Dict[str, int] = {}

    for col in headers:
        non_empty = [r.get(col, "") for r in raw_rows if r.get(col, "") != ""]
        parseable = 0
        for val in non_empty:
            try:
                num = float(val)
                if math.isfinite(num):
                    parseable += 1
            except ValueError:
                pass
        if non_empty and parseable / len(non_empty) >= 0.85 and len(numeric_cols) < max_cols:
            numeric_cols.append(col)
            missing_counts[col] = len(raw_rows) - parseable
        elif id_col is None:
            id_col = col

    if len(numeric_cols) < 2:
        raise ValueError("CSV must contain at least 2 numerical medical feature columns.")

    records: List[Dict[str, Any]] = []
    total_missing = sum(missing_counts.values())
    for i, r in enumerate(raw_rows):
        rec: Dict[str, Any] = {"Patient_ID": r.get(id_col, f"ROW-{i + 1:03d}") if id_col else f"ROW-{i + 1:03d}"}
        for col in numeric_cols:
            val_str = r.get(col, "")
            if val_str == "":
                rec[col] = None
            else:
                try:
                    val = float(val_str)
                    rec[col] = round(val, 4) if math.isfinite(val) else None
                except ValueError:
                    rec[col] = None
        records.append(rec)

    return {
        "name": f"Uploaded CSV ({len(records)} × {len(numeric_cols)})",
        "is_synthetic": False,
        "features": numeric_cols,
        "feature_metadata": [
            {"key": c, "label": c.replace("_", " "), "unit": "val", "description": f"Uploaded numeric column {c}"}
            for c in numeric_cols
        ],
        "records": records,
        "missing_values": missing_counts,
        "total_missing": total_missing,
    }


def _column_stats(values: List[float]) -> Dict[str, float]:
    n = len(values)
    sorted_vals = sorted(values)
    mean = sum(values) / n
    var = sum((x - mean) ** 2 for x in values) / (n - 1 if n > 1 else 1)
    std = math.sqrt(var)

    def percentile(p: float) -> float:
        idx = (n - 1) * p
        lo = math.floor(idx)
        hi = math.ceil(idx)
        if lo == hi:
            return sorted_vals[lo]
        return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (idx - lo)

    return {
        "count": n,
        "mean": round(mean, 4),
        "std": round(std, 4),
        "variance": round(var, 4),
        "min": round(sorted_vals[0], 4),
        "q1": round(percentile(0.25), 4),
        "median": round(percentile(0.5), 4),
        "q3": round(percentile(0.75), 4),
        "max": round(sorted_vals[-1], 4),
    }


def analyze_dataset(
    records: List[Dict[str, Any]],
    selected_features: List[str],
    normalization: str = "zscore",
    imputation: str = "mean",
    patient_index: int = 0,
) -> Dict[str, Any]:
    """Run full preprocessing, normalization, statistics, correlation matrix, and vector representation."""
    if not records:
        raise ValueError("Dataset contains no records.")
    if not selected_features or len(selected_features) < 2:
        raise ValueError("Select at least 2 numerical features for matrix analysis.")
    if normalization not in ("raw", "zscore", "minmax"):
        raise ValueError("Normalization must be 'raw', 'zscore', or 'minmax'.")
    if imputation not in ("mean", "median", "zero"):
        raise ValueError("Imputation must be 'mean', 'median', or 'zero'.")

    n = len(records)
    d = len(selected_features)

    # Extract raw columns with missing-value validation
    missing_report: Dict[str, int] = {}
    imputed_matrix: List[List[float]] = [[0.0] * d for _ in range(n)]

    for j, feat in enumerate(selected_features):
        valid_vals: List[float] = []
        raw_col: List[Optional[float]] = []
        miss = 0
        for row in records:
            v = row.get(feat)
            if v is None or v == "":
                raw_col.append(None)
                miss += 1
            else:
                num = validate_finite_number(v, f"{feat}")
                raw_col.append(num)
                valid_vals.append(num)
        missing_report[feat] = miss

        if not valid_vals:
            raise ValueError(f"Feature '{feat}' has no valid numeric values.")

        if imputation == "mean":
            fill = sum(valid_vals) / len(valid_vals)
        elif imputation == "median":
            sv = sorted(valid_vals)
            mid = len(sv) // 2
            fill = sv[mid] if len(sv) % 2 else (sv[mid - 1] + sv[mid]) / 2.0
        else:
            fill = 0.0

        for i in range(n):
            imputed_matrix[i][j] = raw_col[i] if raw_col[i] is not None else fill

    # Descriptive stats on imputed raw data (keep full float64 precision for downstream math)
    stats: List[Dict[str, Any]] = []
    means: List[float] = []
    stds: List[float] = []
    mins: List[float] = []
    maxs: List[float] = []

    for j, feat in enumerate(selected_features):
        col = [imputed_matrix[i][j] for i in range(n)]
        raw_mean = sum(col) / n
        raw_var = sum((x - raw_mean) ** 2 for x in col) / (n - 1 if n > 1 else 1)
        raw_std = math.sqrt(raw_var)
        means.append(raw_mean)
        stds.append(raw_std)
        mins.append(min(col))
        maxs.append(max(col))
        cs = _column_stats(col)
        stats.append({"feature": feat, "missing": missing_report[feat], **cs})

    # Normalization
    norm_matrix: List[List[float]] = [[0.0] * d for _ in range(n)]
    if normalization == "raw":
        norm_matrix = [row[:] for row in imputed_matrix]
    elif normalization == "zscore":
        for i in range(n):
            for j in range(d):
                s = stds[j]
                norm_matrix[i][j] = (imputed_matrix[i][j] - means[j]) / s if s > 1e-12 else 0.0
    elif normalization == "minmax":
        for i in range(n):
            for j in range(d):
                span = maxs[j] - mins[j]
                norm_matrix[i][j] = (imputed_matrix[i][j] - mins[j]) / span if span > 1e-12 else 0.0

    # Pearson correlation matrix (manual computation)
    corr: List[List[float]] = [[0.0] * d for _ in range(d)]
    for a in range(d):
        for b in range(d):
            if a == b:
                corr[a][b] = 1.0
            elif b > a:
                num = sum((imputed_matrix[i][a] - means[a]) * (imputed_matrix[i][b] - means[b]) for i in range(n))
                den_a = math.sqrt(sum((imputed_matrix[i][a] - means[a]) ** 2 for i in range(n)))
                den_b = math.sqrt(sum((imputed_matrix[i][b] - means[b]) ** 2 for i in range(n)))
                r = num / (den_a * den_b) if (den_a > 1e-12 and den_b > 1e-12) else 0.0
                r = max(-1.0, min(1.0, clean_float(r)))
                corr[a][b] = r
                corr[b][a] = r

    # Covariance matrix (on selected normalized matrix)
    cov_means = [sum(norm_matrix[i][j] for i in range(n)) / n for j in range(d)]
    cov: List[List[float]] = [[0.0] * d for _ in range(d)]
    denom = max(n - 1, 1)
    for a in range(d):
        for b in range(d):
            cov[a][b] = sum(
                (norm_matrix[i][a] - cov_means[a]) * (norm_matrix[i][b] - cov_means[b]) for i in range(n)
            ) / denom

    # Patient vector spotlight
    p_idx = max(0, min(n - 1, int(patient_index)))
    raw_vec = imputed_matrix[p_idx]
    norm_vec = norm_matrix[p_idx]
    raw_l2 = math.sqrt(sum(x * x for x in raw_vec))
    norm_l2 = math.sqrt(sum(x * x for x in norm_vec))

    # Build normalized preview rows
    preview_rows: List[Dict[str, Any]] = []
    for i in range(n):
        row_obj: Dict[str, Any] = {"Patient_ID": records[i].get("Patient_ID", f"PT-{i + 1:03d}")}
        for j, feat in enumerate(selected_features):
            row_obj[feat] = round(norm_matrix[i][j], 4)
        preview_rows.append(row_obj)

    # Strongest correlation pairs
    pairs: List[Dict[str, Any]] = []
    for a in range(d):
        for b in range(a + 1, d):
            pairs.append({
                "feature_a": selected_features[a],
                "feature_b": selected_features[b],
                "r": round(corr[a][b], 4),
                "abs_r": round(abs(corr[a][b]), 4),
            })
    pairs.sort(key=lambda p: p["abs_r"], reverse=True)

    return {
        "dimensions": {"rows": n, "cols": d},
        "features": selected_features,
        "normalization": normalization,
        "imputation": imputation,
        "missing_report": missing_report,
        "total_missing": sum(missing_report.values()),
        "statistics": stats,
        "correlation_matrix": round_matrix(corr, 4),
        "covariance_matrix": round_matrix(cov, 4),
        "top_correlations": pairs[:6],
        "normalized_preview": preview_rows,
        "raw_matrix": round_matrix(imputed_matrix, 4),
        "normalized_matrix": round_matrix(norm_matrix, 4),
        "patient_vector": {
            "index": p_idx,
            "patient_id": records[p_idx].get("Patient_ID", f"PT-{p_idx + 1:03d}"),
            "raw": round_vector(raw_vec, 4),
            "normalized": round_vector(norm_vec, 4),
            "raw_norm": round(raw_l2, 4),
            "normalized_norm": round(norm_l2, 4),
        },
        "verification": {
            "correlation_diagonal_check": all(abs(corr[i][i] - 1.0) < 1e-12 for i in range(d)),
            "correlation_symmetry_max_err": round(
                max((abs(corr[i][j] - corr[j][i]) for i in range(d) for j in range(d)), default=0.0), 12
            ),
            "zscore_mean_check": (
                round(max(abs(sum(norm_matrix[i][j] for i in range(n)) / n) for j in range(d)), 12)
                if normalization == "zscore"
                else None
            ),
        },
    }
