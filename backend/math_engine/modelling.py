"""Mathematical Modelling: Polynomial Regression (Normal Equations), Horner's Method, and Aberth–Ehrlich Root Finding."""

from __future__ import annotations

import cmath
import math
from typing import Any, Dict, List, Tuple

from .primitives import (
    clean_float,
    frobenius_norm,
    mat_mul,
    mat_vec_mul,
    round_matrix,
    round_vector,
    solve_linear_basic,
    transpose,
    validate_finite_number,
    validate_vector,
)


def horner_eval(coeffs_desc: List[float], x: float) -> Tuple[float, float, List[Dict[str, float]]]:
    """Evaluate polynomial p(x) and derivative p'(x) via Horner's method.

    coeffs_desc: [a_n, a_{n-1}, ..., a_1, a_0] (highest power first).
    """
    b = 0.0
    db = 0.0
    steps: List[Dict[str, float]] = []
    for idx, a in enumerate(coeffs_desc):
        if idx == 0:
            b = a
            db = 0.0
        else:
            db = db * x + b
            b = b * x + a
        steps.append({"step": idx, "coeff": round(a, 6), "accumulator": round(b, 6)})
    return b, db, steps


def horner_complex(coeffs_desc: List[float], z: complex) -> Tuple[complex, complex]:
    """Evaluate complex p(z) and p'(z) via Horner's method."""
    b = complex(coeffs_desc[0], 0.0)
    db = 0j
    for a in coeffs_desc[1:]:
        db = db * z + b
        b = b * z + a
    return b, db


def aberth_ehrlich_roots(coeffs_desc: List[float], max_iter: int = 200, tol: float = 1e-12) -> Dict[str, Any]:
    """Find all complex and real roots simultaneously using the Aberth–Ehrlich iteration."""
    # Trim leading near-zero coefficients
    start = 0
    while start < len(coeffs_desc) - 1 and abs(coeffs_desc[start]) < 1e-14:
        start += 1
    c = coeffs_desc[start:]
    deg = len(c) - 1
    if deg < 1:
        raise ValueError("Polynomial degree must be at least 1 for root finding.")

    # Normalize to monic
    lead = c[0]
    monic = [a / lead for a in c]

    # Cauchy upper bound for root modulus
    radius = 1.0 + max(abs(a) for a in monic[1:])
    # Asymmetric initial guesses on circle to break symmetry
    roots: List[complex] = [
        cmath.rect(radius * 0.85, 2.0 * math.pi * k / deg + 0.13)
        for k in range(deg)
    ]

    converged = False
    iters_used = 0
    history: List[Dict[str, Any]] = []

    for it in range(1, max_iter + 1):
        iters_used = it
        max_step = 0.0
        for k in range(deg):
            zk = roots[k]
            pz, dpz = horner_complex(monic, zk)
            if abs(pz) < tol:
                continue
            if abs(dpz) < 1e-15:
                roots[k] += 1e-4 + 1e-4j
                continue
            newton = pz / dpz
            denom_sum = sum(1.0 / (zk - roots[j]) for j in range(deg) if j != k and abs(zk - roots[j]) > 1e-15)
            denom = 1.0 - newton * denom_sum
            offset = newton / denom if abs(denom) > 1e-15 else newton
            roots[k] -= offset
            max_step = max(max_step, abs(offset))

        if it <= 10 or it % 10 == 0 or max_step < tol:
            history.append({
                "iteration": it,
                "max_update": round(max_step, 12),
                "max_residual": round(max(abs(horner_complex(monic, r)[0]) for r in roots), 12),
            })
        if max_step < tol:
            converged = True
            break

    # Sort nicely: real part asc, then imag abs asc
    roots.sort(key=lambda r: (round(r.real, 6), abs(r.imag)))

    formatted = []
    for idx, r in enumerate(roots):
        pz_val = abs(horner_complex(c, r)[0])
        is_real = abs(r.imag) < 1e-6
        re = clean_float(r.real, 1e-9)
        im = 0.0 if is_real else clean_float(r.imag, 1e-9)
        label = (
            f"{re:.6f}"
            if is_real
            else f"{re:.5f} {'+' if im >= 0 else '−'} {abs(im):.5f}i"
        )
        formatted.append({
            "index": idx + 1,
            "real": round(re, 6),
            "imag": round(im, 6),
            "is_real": is_real,
            "label": label,
            "residual": round(pz_val, 12),
        })

    return {
        "degree": deg,
        "monic_coefficients": round_vector(monic, 6),
        "roots": formatted,
        "converged": converged,
        "iterations": iters_used,
        "convergence_history": history[:15],
        "max_residual": round(max(r["residual"] for r in formatted), 12),
    }


def compute_polynomial_regression(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Fit y ≈ Σ c_k x^k manually via Vandermonde matrix & Normal Equations (VᵀV)c = Vᵀy."""
    xs = validate_vector(payload.get("x"), "x values", max_len=200)
    ys = validate_vector(payload.get("y"), "y values", max_len=200)
    degree = int(payload.get("degree", 2))
    eval_x = validate_finite_number(payload.get("eval_x", xs[len(xs) // 2]), "evaluation x")

    if len(xs) != len(ys):
        raise ValueError(f"x ({len(xs)}) and y ({len(ys)}) must have identical lengths.")
    if len(xs) < 2:
        raise ValueError("At least 2 data points are required for regression.")
    if degree < 1 or degree > 8:
        raise ValueError("Polynomial degree must be between 1 and 8.")
    if degree >= len(xs):
        raise ValueError(f"Degree ({degree}) must be strictly less than number of points ({len(xs)}).")

    n = len(xs)
    # Build Vandermonde matrix V (ascending powers: 1, x, x², ..., x^d)
    V = [[xs[i] ** p for p in range(degree + 1)] for i in range(n)]
    Vt = transpose(V)
    VtV = mat_mul(Vt, V)
    Vty = mat_vec_mul(Vt, ys)

    # Solve normal equations manually
    coeffs_asc = solve_linear_basic(VtV, Vty)
    coeffs_desc = list(reversed(coeffs_asc))

    # Predictions & error metrics
    y_hat = [horner_eval(coeffs_desc, xi)[0] for xi in xs]
    residuals = [ys[i] - y_hat[i] for i in range(n)]
    y_mean = sum(ys) / n
    ss_res = sum(r * r for r in residuals)
    ss_tot = sum((yi - y_mean) ** 2 for yi in ys)
    r_squared = 1.0 - (ss_res / ss_tot) if ss_tot > 1e-15 else 1.0
    adj_r2 = 1.0 - (1.0 - r_squared) * (n - 1) / max(n - degree - 1, 1)
    rmse = math.sqrt(ss_res / n)
    mae = sum(abs(r) for r in residuals) / n

    # Smooth fitted curve points for charting
    x_min, x_max = min(xs), max(xs)
    pad = (x_max - x_min) * 0.05 or 1.0
    curve = []
    for k in range(60):
        xc = (x_min - pad) + (x_max - x_min + 2 * pad) * k / 59.0
        yc = horner_eval(coeffs_desc, xc)[0]
        curve.append({"x": round(xc, 4), "y_fit": round(yc, 4)})

    # Scatter data with predictions and residuals
    points = [
        {"x": round(xs[i], 4), "y": round(ys[i], 4), "y_hat": round(y_hat[i], 4), "residual": round(residuals[i], 4)}
        for i in range(n)
    ]

    # Horner evaluation at user point
    eval_y, eval_dy, horner_steps = horner_eval(coeffs_desc, eval_x)

    # Roots via Aberth-Ehrlich
    roots_info = None
    try:
        roots_info = aberth_ehrlich_roots(coeffs_desc)
    except Exception:
        roots_info = None

    # Format equation string cleanly
    terms = []
    for idx, coeff in enumerate(coeffs_desc):
        power = degree - idx
        c_val = clean_float(coeff, 1e-9)
        if abs(c_val) < 1e-9 and len(terms) > 0:
            continue
        sign = "" if not terms else (" + " if c_val >= 0 else " − ")
        mag = abs(c_val) if terms else c_val
        if power == 0:
            terms.append(f"{sign}{mag:.4f}")
        elif power == 1:
            terms.append(f"{sign}{mag:.4f}x")
        else:
            terms.append(f"{sign}{mag:.4f}x^{power}")

    # Normal equation residual: || (VᵀV)c − Vᵀy ||
    ne_res_vec = [sum(VtV[i][j] * coeffs_asc[j] for j in range(degree + 1)) - Vty[i] for i in range(degree + 1)]
    ne_res = math.sqrt(sum(v * v for v in ne_res_vec))

    return {
        "degree": degree,
        "equation": "p(x) = " + "".join(terms),
        "coefficients_desc": round_vector(coeffs_desc, 6),
        "coefficients_asc": round_vector(coeffs_asc, 6),
        "metrics": {
            "r_squared": round(r_squared, 6),
            "adjusted_r_squared": round(adj_r2, 6),
            "rmse": round(rmse, 6),
            "mae": round(mae, 6),
            "ss_res": round(ss_res, 6),
            "ss_tot": round(ss_tot, 6),
            "normal_eq_residual": round(ne_res, 12),
        },
        "normal_matrix_preview": round_matrix(VtV, 4),
        "normal_rhs": round_vector(Vty, 4),
        "points": points,
        "curve": curve,
        "horner": {
            "x": round(eval_x, 4),
            "p_x": round(eval_y, 6),
            "dp_x": round(eval_dy, 6),
            "steps": horner_steps,
        },
        "roots": roots_info,
    }


def compute_polynomial_roots(payload: Dict[str, Any]) -> Dict[str, Any]:
    coeffs_desc = validate_vector(payload.get("coefficients_desc"), "polynomial coefficients", max_len=13)
    eval_x = validate_finite_number(payload.get("eval_x", 1.0), "evaluation x")
    if len(coeffs_desc) < 2:
        raise ValueError("Provide at least 2 coefficients (degree >= 1).")
    roots_res = aberth_ehrlich_roots(coeffs_desc)
    val, dval, horner_steps = horner_eval(coeffs_desc, eval_x)
    return {
        **roots_res,
        "horner": {
            "x": round(eval_x, 4),
            "p_x": round(val, 6),
            "dp_x": round(dval, 6),
            "steps": horner_steps,
        },
    }
