"""Standalone FastAPI entrypoint for running MEDIATRIX directly with Python/Uvicorn."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from math_engine.dataset import analyze_dataset, generate_synthetic_cohort, parse_csv_dataset
from math_engine.eigen_svd import compute_eigen, compute_svd_analysis
from math_engine.matrices_solver import compute_matrix_operation, solve_linear_system
from math_engine.modelling import compute_polynomial_regression, compute_polynomial_roots
from math_engine.primitives import detect_optional_libraries
from math_engine.transformations import compute_transformation
from math_engine.vectors import compute_vector_lab
from tests.test_math_engine import run_structured_verification

app = FastAPI(title="MEDIATRIX Mathematical Engine")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def _handle(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/health")
def health():
    return {"engine": "MEDIATRIX FastAPI", "libraries": detect_optional_libraries()}


@app.get("/api/dataset/default")
def default_dataset(normalization: str = "zscore", imputation: str = "mean", patient_index: int = 0):
    cohort = generate_synthetic_cohort(60)
    analysis = _handle(
        analyze_dataset,
        cohort["records"],
        cohort["features"],
        normalization=normalization,
        imputation=imputation,
        patient_index=patient_index,
    )
    return {"dataset": cohort, "analysis": analysis}


@app.post("/api/dataset/csv")
def upload_csv(body: Dict[str, Any]):
    dataset = _handle(parse_csv_dataset, body.get("csv_text", ""))
    analysis = _handle(
        analyze_dataset,
        dataset["records"],
        dataset["features"],
        normalization=str(body.get("normalization", "zscore")),
        imputation=str(body.get("imputation", "mean")),
    )
    return {"dataset": dataset, "analysis": analysis}


@app.post("/api/dataset/analyze")
def reanalyze_dataset(body: Dict[str, Any]):
    return _handle(
        analyze_dataset,
        body.get("records", []),
        body.get("selected_features", []),
        normalization=str(body.get("normalization", "zscore")),
        imputation=str(body.get("imputation", "mean")),
        patient_index=int(body.get("patient_index", 0)),
    )


@app.post("/api/vectors/compute")
def vectors(body: Dict[str, Any]):
    return _handle(compute_vector_lab, body)


@app.post("/api/matrix/operate")
def matrix_op(body: Dict[str, Any]):
    return _handle(compute_matrix_operation, body)


@app.post("/api/solver/linear")
def linear_solver(body: Dict[str, Any]):
    return _handle(solve_linear_system, body)


@app.post("/api/transform/compute")
def transform(body: Dict[str, Any]):
    return _handle(compute_transformation, body)


@app.post("/api/eigen/compute")
def eigen(body: Dict[str, Any]):
    return _handle(compute_eigen, body)


@app.post("/api/svd/compute")
def svd(body: Dict[str, Any]):
    return _handle(compute_svd_analysis, body)


@app.post("/api/modelling/regression")
def regression(body: Dict[str, Any]):
    return _handle(compute_polynomial_regression, body)


@app.post("/api/modelling/roots")
def roots(body: Dict[str, Any]):
    return _handle(compute_polynomial_roots, body)


@app.post("/api/verify/run")
def verify():
    return run_structured_verification()
