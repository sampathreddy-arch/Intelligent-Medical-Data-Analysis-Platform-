"""2D and 3D Linear Transformation Studio computation engine."""

from __future__ import annotations

import math
from typing import Any, Dict, List

from .primitives import (
    clean_float,
    determinant,
    identity,
    is_orthogonal,
    mat_mul,
    mat_vec_mul,
    round_matrix,
    round_vector,
    validate_finite_number,
)


def _build_transform_2d(op: Dict[str, Any]) -> List[List[float]]:
    kind = str(op.get("type", "rotation")).lower()
    if kind == "rotation":
        angle_deg = validate_finite_number(op.get("angle_deg", 0.0), "rotation angle")
        t = math.radians(angle_deg)
        return [[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]]
    if kind == "scaling":
        sx = validate_finite_number(op.get("sx", 1.0), "scale x")
        sy = validate_finite_number(op.get("sy", 1.0), "scale y")
        return [[sx, 0.0], [0.0, sy]]
    if kind == "reflection":
        axis = str(op.get("axis", "x")).lower()
        if axis == "x":
            return [[1.0, 0.0], [0.0, -1.0]]
        if axis == "y":
            return [[-1.0, 0.0], [0.0, 1.0]]
        if axis == "y=x":
            return [[0.0, 1.0], [1.0, 0.0]]
        if axis == "y=-x":
            return [[0.0, -1.0], [-1.0, 0.0]]
        if axis == "origin":
            return [[-1.0, 0.0], [0.0, -1.0]]
        return [[1.0, 0.0], [0.0, 1.0]]
    if kind == "shearing":
        kx = validate_finite_number(op.get("kx", 0.0), "shear kx")
        ky = validate_finite_number(op.get("ky", 0.0), "shear ky")
        return [[1.0, kx], [ky, 1.0]]
    raise ValueError(f"Unsupported 2D transformation type: {kind}")


def _build_transform_3d(op: Dict[str, Any]) -> List[List[float]]:
    kind = str(op.get("type", "rotation")).lower()
    if kind == "rotation":
        angle_deg = validate_finite_number(op.get("angle_deg", 0.0), "rotation angle")
        axis = str(op.get("axis", "z")).lower()
        t = math.radians(angle_deg)
        c, s = math.cos(t), math.sin(t)
        if axis == "x":
            return [[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]]
        if axis == "y":
            return [[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]]
        return [[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]]
    if kind == "scaling":
        sx = validate_finite_number(op.get("sx", 1.0), "scale x")
        sy = validate_finite_number(op.get("sy", 1.0), "scale y")
        sz = validate_finite_number(op.get("sz", 1.0), "scale z")
        return [[sx, 0.0, 0.0], [0.0, sy, 0.0], [0.0, 0.0, sz]]
    if kind == "reflection":
        plane = str(op.get("axis", "xy")).lower()
        if plane == "xy":
            return [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, -1.0]]
        if plane == "yz":
            return [[-1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
        if plane == "xz":
            return [[1.0, 0.0, 0.0], [0.0, -1.0, 0.0], [0.0, 0.0, 1.0]]
        return [[-1.0, 0.0, 0.0], [0.0, -1.0, 0.0], [0.0, 0.0, -1.0]]
    if kind == "shearing":
        kx = validate_finite_number(op.get("kx", 0.0), "shear xy")
        ky = validate_finite_number(op.get("ky", 0.0), "shear xz")
        kz = validate_finite_number(op.get("kz", 0.0), "shear yz")
        return [[1.0, kx, ky], [0.0, 1.0, kz], [0.0, 0.0, 1.0]]
    raise ValueError(f"Unsupported 3D transformation type: {kind}")


def compute_transformation(payload: Dict[str, Any]) -> Dict[str, Any]:
    dim = int(payload.get("dimension", 2))
    if dim not in (2, 3):
        raise ValueError("Transformation dimension must be 2 or 3.")

    operations = payload.get("operations", [])
    if not isinstance(operations, list):
        raise ValueError("operations must be a list.")

    composite = identity(dim)
    applied: List[Dict[str, Any]] = []

    # Matrix composition order: apply operations in sequence: M_total = M_k · ... · M_2 · M_1
    for idx, op in enumerate(operations):
        mat = _build_transform_2d(op) if dim == 2 else _build_transform_3d(op)
        composite = mat_mul(mat, composite)
        applied.append({
            "step": idx + 1,
            "type": op.get("type"),
            "label": op.get("label", str(op.get("type", "")).capitalize()),
            "matrix": round_matrix(mat, 5),
            "det": round(clean_float(determinant(mat)), 5),
        })

    det_val = determinant(composite)
    ortho, ortho_err = is_orthogonal(composite, tol=1e-6)
    orientation_reversed = det_val < -1e-9
    is_degenerate = abs(det_val) < 1e-8

    if dim == 2:
        basis_orig = [[1.0, 0.0], [0.0, 1.0]]
        square_orig = [[0.0, 0.0], [1.0, 0.0], [1.0, 1.0], [0.0, 1.0]]
        circle_orig = [
            [math.cos(2 * math.pi * k / 48), math.sin(2 * math.pi * k / 48)]
            for k in range(48)
        ]
        basis_trans = [mat_vec_mul(composite, b) for b in basis_orig]
        square_trans = [mat_vec_mul(composite, p) for p in square_orig]
        circle_trans = [mat_vec_mul(composite, p) for p in circle_orig]

        geometry = {
            "basis_original": round_matrix(basis_orig, 4),
            "basis_transformed": round_matrix(basis_trans, 4),
            "unit_square_original": round_matrix(square_orig, 4),
            "unit_square_transformed": round_matrix(square_trans, 4),
            "unit_circle_original": round_matrix(circle_orig, 4),
            "unit_circle_transformed": round_matrix(circle_trans, 4),
        }
    else:
        basis_orig = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
        cube_orig = [
            [0.0, 0.0, 0.0], [1.0, 0.0, 0.0], [1.0, 1.0, 0.0], [0.0, 1.0, 0.0],
            [0.0, 0.0, 1.0], [1.0, 0.0, 1.0], [1.0, 1.0, 1.0], [0.0, 1.0, 1.0],
        ]
        basis_trans = [mat_vec_mul(composite, b) for b in basis_orig]
        cube_trans = [mat_vec_mul(composite, p) for p in cube_orig]
        geometry = {
            "basis_original": round_matrix(basis_orig, 4),
            "basis_transformed": round_matrix(basis_trans, 4),
            "unit_cube_original": round_matrix(cube_orig, 4),
            "unit_cube_transformed": round_matrix(cube_trans, 4),
        }

    return {
        "dimension": dim,
        "composite_matrix": round_matrix(composite, 6),
        "applied_operations": applied,
        "determinant": round(clean_float(det_val), 6),
        "measure_label": "Area Scale Factor" if dim == 2 else "Volume Scale Factor",
        "scale_factor": round(abs(det_val), 6),
        "orientation_reversed": orientation_reversed,
        "is_degenerate": is_degenerate,
        "is_orthogonal": ortho,
        "orthogonality_error": round(ortho_err, 10),
        "preserves_lengths": ortho,
        "preserves_angles": ortho,
        "geometry": geometry,
    }
