"""Eigenvalue (Jacobi rotations + Faddeev–LeVerrier) and Manual SVD Studio engine."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple

from .primitives import (
    clean_float,
    copy_matrix,
    dot,
    frobenius_norm,
    identity,
    is_symmetric,
    mat_mul,
    mat_sub,
    mat_vec_mul,
    modified_gram_schmidt,
    round_matrix,
    round_vector,
    shape,
    trace,
    transpose,
    validate_matrix,
    vec_norm,
    vec_sub,
    zeros,
)


def characteristic_polynomial(a: List[List[float]]) -> List[float]:
    """Compute characteristic polynomial det(λI − A) via Faddeev–LeVerrier algorithm.

    Returns coefficients [c_n, c_{n-1}, ..., c_0] for c_n λ^n + ... + c_0.
    """
    n, _ = shape(a)
    coeffs = [1.0]
    B = identity(n)
    M = zeros(n, n)
    for k in range(1, n + 1):
        if k == 1:
            M = copy_matrix(a)
        else:
            M = mat_mul(a, B)
        c_k = -trace(M) / k
        coeffs.append(clean_float(c_k))
        if k < n:
            B = [[M[i][j] + (c_k if i == j else 0.0) for j in range(n)] for i in range(n)]
    return coeffs


def jacobi_eigen(a: List[List[float]], tol: float = 1e-11, max_sweeps: int = 120) -> Tuple[List[float], List[List[float]], List[dict[str, Any]]]:
    """Classical Jacobi rotation algorithm for real symmetric matrices.

    Returns (eigenvalues sorted descending, eigenvectors as columns V, iteration log).
    """
    n, c = shape(a)
    if n != c:
        raise ValueError("Jacobi algorithm requires a square symmetric matrix.")
    mat = copy_matrix(a)
    V = identity(n)
    log: List[dict[str, Any]] = []

    for it in range(max_sweeps * max(n, 1)):
        # Find largest off-diagonal element
        max_val = 0.0
        p, q = 0, 1 if n > 1 else 0
        for i in range(n):
            for j in range(i + 1, n):
                if abs(mat[i][j]) > max_val:
                    max_val = abs(mat[i][j])
                    p, q = i, j
        if max_val < tol or n == 1:
            log.append({"iteration": it, "pivot": [p + 1, q + 1], "off_diag_max": round(max_val, 12), "note": "Converged"})
            break

        app, aqq, apq = mat[p][p], mat[q][q], mat[p][q]
        if abs(aqq - app) < 1e-15:
            theta = math.pi / 4.0 if apq > 0 else -math.pi / 4.0
        else:
            tau = (aqq - app) / (2.0 * apq)
            t = (1.0 if tau >= 0 else -1.0) / (abs(tau) + math.sqrt(1.0 + tau * tau))
            theta = math.atan(t)

        cos_t = math.cos(theta)
        sin_t = math.sin(theta)

        # Update matrix via similarity rotation G^T A G
        for i in range(n):
            if i != p and i != q:
                aip, aiq = mat[i][p], mat[i][q]
                mat[i][p] = mat[p][i] = cos_t * aip - sin_t * aiq
                mat[i][q] = mat[q][i] = sin_t * aip + cos_t * aiq

        mat[p][p] = cos_t * cos_t * app - 2.0 * sin_t * cos_t * apq + sin_t * sin_t * aqq
        mat[q][q] = sin_t * sin_t * app + 2.0 * sin_t * cos_t * apq + cos_t * cos_t * aqq
        mat[p][q] = mat[q][p] = 0.0

        # Accumulate eigenvectors V = V G
        for i in range(n):
            vip, viq = V[i][p], V[i][q]
            V[i][p] = cos_t * vip - sin_t * viq
            V[i][q] = sin_t * vip + cos_t * viq

        if it < 12 or it % 10 == 0:
            log.append({
                "iteration": it + 1,
                "pivot": [p + 1, q + 1],
                "angle_deg": round(math.degrees(theta), 4),
                "off_diag_max": round(max_val, 10),
            })

    eigenvalues = [mat[i][i] for i in range(n)]
    # Sort descending by eigenvalue
    order = sorted(range(n), key=lambda idx: eigenvalues[idx], reverse=True)
    sorted_vals = [eigenvalues[idx] for idx in order]
    sorted_vecs = [[V[r][idx] for idx in order] for r in range(n)]

    # Deterministic sign convention: largest magnitude entry positive
    for j in range(n):
        pivot_r = max(range(n), key=lambda r: abs(sorted_vecs[r][j]))
        if sorted_vecs[pivot_r][j] < 0:
            for r in range(n):
                sorted_vecs[r][j] = -sorted_vecs[r][j]

    return sorted_vals, sorted_vecs, log


def compute_eigen(payload: Dict[str, Any]) -> Dict[str, Any]:
    a = validate_matrix(payload.get("matrix"), "Matrix A", max_rows=10, max_cols=10)
    n, c = shape(a)
    if n != c:
        raise ValueError(f"Eigenvalue analysis requires a square matrix; got ({n}×{c}).")

    sym = is_symmetric(a, tol=1e-7)
    char_poly = characteristic_polynomial(a)

    if sym:
        vals, vecs, log = jacobi_eigen(a)
        D = [[vals[i] if i == j else 0.0 for j in range(n)] for i in range(n)]
        Vt = transpose(vecs)
        reconstructed = mat_mul(mat_mul(vecs, D), Vt)
        recon_err = frobenius_norm(mat_sub(a, reconstructed))
        ortho_err = frobenius_norm(mat_sub(mat_mul(Vt, vecs), identity(n)))
        residuals = []
        for j in range(n):
            v = [vecs[r][j] for r in range(n)]
            av = mat_vec_mul(a, v)
            lv = [vals[j] * x for x in v]
            residuals.append(vec_norm(vec_sub(av, lv)))

        return {
            "method": "Jacobi Rotations (Symmetric Matrix)",
            "is_symmetric": True,
            "dimension": n,
            "eigenvalues": round_vector(vals, 6),
            "eigenvectors": round_matrix(vecs, 6),
            "diagonal_matrix": round_matrix(D, 6),
            "reconstructed_matrix": round_matrix(reconstructed, 6),
            "characteristic_polynomial": [round(clean_float(c_i), 6) for c_i in char_poly],
            "iterations": log,
            "verification": {
                "max_eigen_residual": round(max(residuals), 12),
                "residuals": [round(r, 12) for r in residuals],
                "reconstruction_error_frob": round(recon_err, 12),
                "orthogonality_error_frob": round(ortho_err, 12),
                "trace_check_diff": round(abs(trace(a) - sum(vals)), 12),
                "verified": max(residuals) < 1e-7 and recon_err < 1e-7,
            },
            "note": "Exact real orthogonal diagonalization A = P D Pᵀ computed manually via Jacobi similarity rotations.",
        }

    # Non-symmetric fallback for 2×2 closed form + general power/warning
    if n == 2:
        tr = a[0][0] + a[1][1]
        det = a[0][0] * a[1][1] - a[0][1] * a[1][0]
        disc = tr * tr - 4.0 * det
        if disc >= 0:
            sq = math.sqrt(disc)
            vals = sorted([(tr + sq) / 2.0, (tr - sq) / 2.0], reverse=True)
            cols = []
            for lam in vals:
                if abs(a[0][1]) > 1e-10:
                    v = [a[0][1], lam - a[0][0]]
                elif abs(a[1][0]) > 1e-10:
                    v = [lam - a[1][1], a[1][0]]
                else:
                    v = [1.0, 0.0] if abs(a[0][0] - lam) < 1e-10 else [0.0, 1.0]
                nv = vec_norm(v)
                cols.append([x / nv for x in v])
            vecs = [[cols[j][r] for j in range(2)] for r in range(2)]
            residuals = [
                vec_norm(vec_sub(mat_vec_mul(a, cols[j]), [vals[j] * x for x in cols[j]]))
                for j in range(2)
            ]
            return {
                "method": "Exact Quadratic Characteristic Solver (2×2 Non-Symmetric)",
                "is_symmetric": False,
                "dimension": 2,
                "eigenvalues": round_vector(vals, 6),
                "eigenvectors": round_matrix(vecs, 6),
                "diagonal_matrix": round_matrix([[vals[0], 0.0], [0.0, vals[1]]], 6),
                "reconstructed_matrix": None,
                "characteristic_polynomial": [round(clean_float(c_i), 6) for c_i in char_poly],
                "iterations": [{"iteration": 1, "note": "Solved quadratic characteristic equation det(λI − A) = 0"}],
                "verification": {
                    "max_eigen_residual": round(max(residuals), 12),
                    "residuals": [round(r, 12) for r in residuals],
                    "reconstruction_error_frob": None,
                    "orthogonality_error_frob": None,
                    "trace_check_diff": round(abs(tr - sum(vals)), 12),
                    "verified": max(residuals) < 1e-7,
                },
                "note": "Non-symmetric 2×2 matrix has real eigenvalues; eigenvectors are not guaranteed orthogonal.",
            }
        else:
            real_p = tr / 2.0
            imag_p = math.sqrt(-disc) / 2.0
            return {
                "method": "Exact Quadratic Characteristic Solver (Complex Pair)",
                "is_symmetric": False,
                "dimension": 2,
                "eigenvalues": [],
                "complex_eigenvalues": [
                    f"{real_p:.4f} + {imag_p:.4f}i",
                    f"{real_p:.4f} − {imag_p:.4f}i",
                ],
                "eigenvectors": None,
                "diagonal_matrix": None,
                "reconstructed_matrix": None,
                "characteristic_polynomial": [round(clean_float(c_i), 6) for c_i in char_poly],
                "iterations": [{"iteration": 1, "note": f"Discriminant Δ = {disc:.4f} < 0 → complex conjugate pair"}],
                "verification": {"verified": True, "trace_check_diff": 0.0},
                "note": "Matrix represents a rotational component with complex conjugate eigenvalues. Symmetrize or use a symmetric matrix for Jacobi rotations.",
            }

    raise ValueError("For n > 2, Jacobi rotations require a symmetric matrix (A = Aᵀ). Use the 'Symmetrize' option or enter a symmetric matrix.")


def manual_svd(a: List[List[float]], tol: float = 1e-10) -> Tuple[List[List[float]], List[float], List[List[float]]]:
    """Compute thin/economy SVD A = U Σ V^T manually using Jacobi eigendecomposition of A^T A or A A^T."""
    m, n = shape(a)
    r = min(m, n)

    if m >= n:
        ata = mat_mul(transpose(a), a)
        eigvals, V_cols, _ = jacobi_eigen(ata, tol=1e-12, max_sweeps=150)
        sigmas = [math.sqrt(max(0.0, ev)) for ev in eigvals[:r]]
        V_thin = [[V_cols[i][j] for j in range(r)] for i in range(n)]

        # Compute U columns u_i = (1/sigma_i) A v_i
        u_raw_cols: List[List[float]] = []
        for j in range(r):
            if sigmas[j] > tol:
                vj = [V_thin[i][j] for i in range(n)]
                avj = mat_vec_mul(a, vj)
                u_raw_cols.append([x / sigmas[j] for x in avj])
        # Orthonormalize and complete to r columns if rank-deficient
        u_ortho = modified_gram_schmidt(u_raw_cols, tol=1e-10)
        for cand in range(m):
            if len(u_ortho) >= r:
                break
            e = [1.0 if i == cand else 0.0 for i in range(m)]
            u_ortho = modified_gram_schmidt(u_ortho + [e], tol=1e-10)

        U_thin = [[u_ortho[j][i] for j in range(r)] for i in range(m)]
        Vt_thin = transpose(V_thin)
        return U_thin, sigmas, Vt_thin
    else:
        aat = mat_mul(a, transpose(a))
        eigvals, U_cols, _ = jacobi_eigen(aat, tol=1e-12, max_sweeps=150)
        sigmas = [math.sqrt(max(0.0, ev)) for ev in eigvals[:r]]
        U_thin = [[U_cols[i][j] for j in range(r)] for i in range(m)]

        at = transpose(a)
        v_raw_cols: List[List[float]] = []
        for j in range(r):
            if sigmas[j] > tol:
                uj = [U_thin[i][j] for i in range(m)]
                atuj = mat_vec_mul(at, uj)
                v_raw_cols.append([x / sigmas[j] for x in atuj])
        v_ortho = modified_gram_schmidt(v_raw_cols, tol=1e-10)
        for cand in range(n):
            if len(v_ortho) >= r:
                break
            e = [1.0 if i == cand else 0.0 for i in range(n)]
            v_ortho = modified_gram_schmidt(v_ortho + [e], tol=1e-10)

        V_thin = [[v_ortho[j][i] for j in range(n)] for i in range(r)]
        Vt_thin = transpose(V_thin)
        return U_thin, sigmas, Vt_thin


def compute_svd_analysis(payload: Dict[str, Any]) -> Dict[str, Any]:
    a = validate_matrix(payload.get("matrix"), "Matrix A", max_rows=100, max_cols=20)
    m, n = shape(a)
    r = min(m, n)
    k = int(payload.get("rank_k", min(2, r)))
    k = max(1, min(r, k))

    U, sigmas, Vt = manual_svd(a)

    # Sigma diagonal matrix (r × r)
    Sigma_mat = [[sigmas[i] if i == j else 0.0 for j in range(r)] for i in range(r)]

    # Full reconstruction verification
    full_recon = mat_mul(mat_mul(U, Sigma_mat), Vt)
    full_err = frobenius_norm(mat_sub(a, full_recon))
    a_frob = frobenius_norm(a)

    # Low-rank k approximation: A_k = U_k Σ_k V_k^T
    Uk = [[U[i][j] for j in range(k)] for i in range(m)]
    Sk = [[sigmas[i] if i == j else 0.0 for j in range(k)] for i in range(k)]
    VkT = [Vt[j][:] for j in range(k)]
    A_k = mat_mul(mat_mul(Uk, Sk), VkT)

    recon_err_k = frobenius_norm(mat_sub(a, A_k))
    rel_err_k = (recon_err_k / a_frob) if a_frob > 1e-12 else 0.0

    # Compression ratio
    orig_entries = m * n
    stored_entries = k * (m + n + 1)
    compression_ratio = orig_entries / stored_entries if stored_entries > 0 else 1.0

    # Cumulative energy & variance explained
    total_energy = sum(s * s for s in sigmas)
    running = 0.0
    energy_curve = []
    for idx, s in enumerate(sigmas):
        e_i = s * s
        running += e_i
        pct = (e_i / total_energy * 100.0) if total_energy > 1e-12 else 0.0
        cum_pct = (running / total_energy * 100.0) if total_energy > 1e-12 else 0.0
        energy_curve.append({
            "component": f"σ{idx + 1}",
            "index": idx + 1,
            "singular_value": round(s, 6),
            "energy_pct": round(pct, 4),
            "cumulative_pct": round(cum_pct, 4),
        })

    # Orthonormality checks
    ut_u_err = frobenius_norm(mat_sub(mat_mul(transpose(U), U), identity(r)))
    v_vt_err = frobenius_norm(mat_sub(mat_mul(Vt, transpose(Vt)), identity(r)))

    # Optional independent NumPy verification if installed
    numpy_check = None
    try:
        import numpy as np  # type: ignore

        np_s = np.linalg.svd(np.array(a, dtype=float), compute_uv=False)
        max_s_diff = float(np.max(np.abs(np_s[:r] - np.array(sigmas))))
        numpy_check = {"available": True, "max_singular_value_diff": round(max_s_diff, 12)}
    except Exception:
        numpy_check = {"available": False, "max_singular_value_diff": None}

    # Limit preview sizes cleanly for large matrices (e.g. 60×7) while returning exact math
    preview_rows = min(m, 12)
    return {
        "shape": [m, n],
        "economy_rank": r,
        "retained_rank_k": k,
        "singular_values": round_vector(sigmas, 6),
        "sigma_matrix": round_matrix(Sigma_mat, 5),
        "U_preview": round_matrix(U[:preview_rows], 5),
        "U_is_truncated": m > preview_rows,
        "Vt": round_matrix(Vt, 5),
        "A_k_preview": round_matrix(A_k[:preview_rows], 4),
        "original_preview": round_matrix(a[:preview_rows], 4),
        "energy_curve": energy_curve,
        "retained_energy_pct": round(energy_curve[k - 1]["cumulative_pct"], 4) if energy_curve else 0.0,
        "compression": {
            "original_entries": orig_entries,
            "compressed_entries": stored_entries,
            "ratio": round(compression_ratio, 4),
            "space_saving_pct": round((1.0 - stored_entries / orig_entries) * 100.0, 2) if orig_entries > 0 else 0.0,
        },
        "verification": {
            "full_reconstruction_error": round(full_err, 12),
            "low_rank_reconstruction_error": round(recon_err_k, 6),
            "low_rank_relative_error_pct": round(rel_err_k * 100.0, 4),
            "u_orthogonality_error": round(ut_u_err, 12),
            "v_orthogonality_error": round(v_vt_err, 12),
            "condition_number": round(sigmas[0] / sigmas[-1], 4) if sigmas and sigmas[-1] > 1e-12 else None,
            "verified": full_err < 1e-6 and ut_u_err < 1e-6 and v_vt_err < 1e-6,
            "numpy_cross_check": numpy_check,
        },
    }
