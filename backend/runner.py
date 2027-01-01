"""Safe JSON stdin/stdout bridge for running the MEDIATRIX Python mathematical engine."""

from __future__ import annotations

import json
import os
import sys
import traceback

# Ensure backend directory is importable regardless of cwd
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from math_engine.dataset import analyze_dataset, generate_synthetic_cohort, parse_csv_dataset
from math_engine.eigen_svd import compute_eigen, compute_svd_analysis
from math_engine.matrices_solver import compute_matrix_operation, solve_linear_system
from math_engine.modelling import compute_polynomial_regression, compute_polynomial_roots
from math_engine.primitives import detect_optional_libraries
from math_engine.transformations import compute_transformation
from math_engine.vectors import compute_vector_lab
from tests.test_math_engine import run_structured_verification


def dispatch(action: str, payload: dict) -> dict:
    if action == "health":
        return {
            "python_version": sys.version.split()[0],
            "libraries": detect_optional_libraries(),
            "engine": "MEDIATRIX Python Mathematical Engine",
        }
    if action == "dataset_default":
        cohort = generate_synthetic_cohort(int(payload.get("n_patients", 60)))
        analysis = analyze_dataset(
            cohort["records"],
            cohort["features"],
            normalization=str(payload.get("normalization", "zscore")),
            imputation=str(payload.get("imputation", "mean")),
            patient_index=int(payload.get("patient_index", 0)),
        )
        return {"dataset": cohort, "analysis": analysis}
    if action == "dataset_parse_csv":
        dataset = parse_csv_dataset(payload.get("csv_text", ""))
        analysis = analyze_dataset(
            dataset["records"],
            dataset["features"],
            normalization=str(payload.get("normalization", "zscore")),
            imputation=str(payload.get("imputation", "mean")),
            patient_index=0,
        )
        return {"dataset": dataset, "analysis": analysis}
    if action == "dataset_analyze":
        return analyze_dataset(
            payload.get("records", []),
            payload.get("selected_features", []),
            normalization=str(payload.get("normalization", "zscore")),
            imputation=str(payload.get("imputation", "mean")),
            patient_index=int(payload.get("patient_index", 0)),
        )
    if action == "vectors":
        return compute_vector_lab(payload)
    if action == "matrix_op":
        return compute_matrix_operation(payload)
    if action == "solve_linear":
        return solve_linear_system(payload)
    if action == "transform":
        return compute_transformation(payload)
    if action == "eigen":
        return compute_eigen(payload)
    if action == "svd":
        return compute_svd_analysis(payload)
    if action == "poly_regression":
        return compute_polynomial_regression(payload)
    if action == "poly_roots":
        return compute_polynomial_roots(payload)
    if action == "verify_run":
        return run_structured_verification()
    raise ValueError(f"Unknown mathematical engine action: {action}")


def main() -> None:
    try:
        raw = sys.stdin.read()
        req = json.loads(raw) if raw.strip() else {}
        action = str(req.get("action", ""))
        payload = req.get("payload", {})
        if not isinstance(payload, dict):
            raise ValueError("Payload must be a JSON object.")
        result = dispatch(action, payload)
        sys.stdout.write(json.dumps({"ok": True, "data": result}))
    except ValueError as exc:
        sys.stdout.write(json.dumps({"ok": False, "error": str(exc), "status": 400}))
        sys.exit(0)
    except Exception as exc:
        sys.stdout.write(json.dumps({
            "ok": False,
            "error": str(exc),
            "trace": traceback.format_exc(limit=3),
            "status": 500,
        }))
        sys.exit(0)


if __name__ == "__main__":
    main()
