"""Vector Laboratory mathematical engine (2D/3D/nD manual operations)."""

from __future__ import annotations

import math
from typing import Any, Dict, List

from .primitives import (
    TOL,
    clean_float,
    dot,
    matrix_rank,
    round_vector,
    validate_finite_number,
    validate_vector,
    vec_norm,
    vec_sub,
)


def compute_vector_lab(payload: Dict[str, Any]) -> Dict[str, Any]:
    u = validate_vector(payload.get("u"), "Vector u", max_len=12)
    v = validate_vector(payload.get("v"), "Vector v", max_len=12)
    scalar = validate_finite_number(payload.get("scalar", 2.0), "scalar k")
    dim = len(u)

    if len(v) != dim:
        raise ValueError(f"Vectors u ({dim}D) and v ({len(v)}D) must have the same dimension.")

    addition = [u[i] + v[i] for i in range(dim)]
    subtraction = [u[i] - v[i] for i in range(dim)]
    scaled_u = [scalar * u[i] for i in range(dim)]
    scaled_v = [scalar * v[i] for i in range(dim)]

    dp = dot(u, v)
    mag_u = vec_norm(u)
    mag_v = vec_norm(v)

    unit_u = [x / mag_u for x in u] if mag_u > TOL else None
    unit_v = [x / mag_v for x in v] if mag_v > TOL else None

    cos_theta = None
    angle_rad = None
    angle_deg = None
    if mag_u > TOL and mag_v > TOL:
        cos_theta = max(-1.0, min(1.0, dp / (mag_u * mag_v)))
        angle_rad = math.acos(cos_theta)
        angle_deg = math.degrees(angle_rad)

    is_orthogonal = (mag_u > TOL and mag_v > TOL and abs(dp) < 1e-7)

    # Cross product for 3D vectors (and signed scalar z-component for 2D)
    cross_vec = None
    cross_mag = None
    cross_perp_check = None
    if dim == 3:
        cross_vec = [
            u[1] * v[2] - u[2] * v[1],
            u[2] * v[0] - u[0] * v[2],
            u[0] * v[1] - u[1] * v[0],
        ]
        cross_mag = vec_norm(cross_vec)
        cross_perp_check = {
            "u_dot_cross": round(clean_float(dot(u, cross_vec)), 12),
            "v_dot_cross": round(clean_float(dot(v, cross_vec)), 12),
        }
    elif dim == 2:
        # 2D parallelogram signed area (equiv. to z-component of 3D embedding)
        cross_mag = abs(u[0] * v[1] - u[1] * v[0])

    # Projection of u onto v
    proj_scalar = None
    proj_u_on_v = None
    orth_comp = None
    proj_verify_dot = None
    if mag_v > TOL:
        proj_scalar = dp / mag_v
        factor = dp / (mag_v * mag_v)
        proj_u_on_v = [factor * x for x in v]
        orth_comp = vec_sub(u, proj_u_on_v)
        proj_verify_dot = clean_float(dot(orth_comp, v))

    # Linear independence check via rank of matrix [u, v] (or [u, v, w] if optional w supplied)
    w_raw = payload.get("w")
    vectors_for_indep = [u, v]
    if w_raw is not None:
        w = validate_vector(w_raw, "Vector w", max_len=12)
        if len(w) != dim:
            raise ValueError(f"Optional vector w ({len(w)}D) must match dimension {dim}.")
        vectors_for_indep.append(w)

    # Columns as vectors → matrix is dim × k
    indep_matrix = [[vec[r] for vec in vectors_for_indep] for r in range(dim)]
    rank_val = matrix_rank(indep_matrix, tol=1e-9)
    num_vecs = len(vectors_for_indep)
    is_independent = rank_val == num_vecs

    # Verification checks
    cauchy_schwarz_ok = abs(dp) <= mag_u * mag_v + 1e-9
    triangle_ok = vec_norm(addition) <= mag_u + mag_v + 1e-9

    steps = [
        {"title": "Dot Product", "formula": "u · v = Σ uᵢvᵢ", "detail": " + ".join(f"({u[i]:.3f})({v[i]:.3f})" for i in range(dim)) + f" = {dp:.6f}"},
        {"title": "Euclidean Norms", "formula": "‖u‖₂ = √(Σ uᵢ²)", "detail": f"‖u‖ = {mag_u:.6f}, ‖v‖ = {mag_v:.6f}"},
        {
            "title": "Angle Between Vectors",
            "formula": "θ = arccos((u · v) / (‖u‖‖v‖))",
            "detail": f"cos(θ) = {cos_theta:.6f}, θ = {angle_deg:.4f}° ({angle_rad:.6f} rad)" if angle_deg is not None else "Undefined (zero vector)",
        },
        {
            "title": "Projection of u onto v",
            "formula": "projᵥ(u) = ((u · v) / (v · v)) · v",
            "detail": f"Scalar proj = {proj_scalar:.6f}, vector = {round_vector(proj_u_on_v, 4)}" if proj_u_on_v is not None else "Undefined (v = 0)",
        },
        {
            "title": "Linear Independence",
            "formula": "rank([u, v" + (", w" if num_vecs == 3 else "") + "]) == k",
            "detail": f"rank = {rank_val}, vector count = {num_vecs} → {'Linearly Independent' if is_independent else 'Linearly Dependent'}",
        },
    ]
    if dim == 3 and cross_vec is not None:
        steps.insert(
            3,
            {
                "title": "Cross Product (3D)",
                "formula": "u × v = (u₂v₃−u₃v₂, u₃v₁−u₁v₃, u₁v₂−u₂v₁)",
                "detail": f"u × v = {round_vector(cross_vec, 4)}, ‖u × v‖ = {cross_mag:.6f} (parallelogram area)",
            },
        )

    return {
        "dimension": dim,
        "u": round_vector(u, 6),
        "v": round_vector(v, 6),
        "scalar": round(scalar, 6),
        "addition": round_vector(addition, 6),
        "subtraction": round_vector(subtraction, 6),
        "scaled_u": round_vector(scaled_u, 6),
        "scaled_v": round_vector(scaled_v, 6),
        "dot_product": round(clean_float(dp), 6),
        "magnitude_u": round(mag_u, 6),
        "magnitude_v": round(mag_v, 6),
        "unit_u": round_vector(unit_u, 6) if unit_u is not None else None,
        "unit_v": round_vector(unit_v, 6) if unit_v is not None else None,
        "cos_theta": round(clean_float(cos_theta), 6) if cos_theta is not None else None,
        "angle_rad": round(angle_rad, 6) if angle_rad is not None else None,
        "angle_deg": round(angle_deg, 4) if angle_deg is not None else None,
        "is_orthogonal": is_orthogonal,
        "cross_product": round_vector(cross_vec, 6) if cross_vec is not None else None,
        "cross_magnitude": round(cross_mag, 6) if cross_mag is not None else None,
        "cross_orthogonality_check": cross_perp_check,
        "projection": {
            "scalar": round(clean_float(proj_scalar), 6) if proj_scalar is not None else None,
            "vector": round_vector(proj_u_on_v, 6) if proj_u_on_v is not None else None,
            "orthogonal_component": round_vector(orth_comp, 6) if orth_comp is not None else None,
            "orthogonality_residual": round(proj_verify_dot, 12) if proj_verify_dot is not None else None,
        },
        "linear_independence": {
            "rank": rank_val,
            "vector_count": num_vecs,
            "is_independent": is_independent,
            "classification": "Linearly Independent" if is_independent else "Linearly Dependent",
        },
        "verification": {
            "cauchy_schwarz_holds": cauchy_schwarz_ok,
            "triangle_inequality_holds": triangle_ok,
            "unit_u_norm_err": round(abs(vec_norm(unit_u) - 1.0), 12) if unit_u is not None else None,
            "unit_v_norm_err": round(abs(vec_norm(unit_v) - 1.0), 12) if unit_v is not None else None,
        },
        "steps": steps,
    }
