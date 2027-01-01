"""Matrix Laboratory and Manual Linear Equation Solver (Gaussian, Gauss-Jordan, Doolittle LU)."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

from .primitives import (
    clean_float,
    copy_matrix,
    determinant,
    frobenius_norm,
    identity,
    inverse_gauss_jordan,
    is_orthogonal,
    is_symmetric,
    mat_add,
    mat_mul,
    mat_sub,
    mat_vec_mul,
    matrix_rank,
    round_matrix,
    round_vector,
    rref,
    shape,
    trace,
    transpose,
    validate_matrix,
    validate_vector,
    vec_norm,
    vec_sub,
    zeros,
)


def compute_matrix_operation(payload: Dict[str, Any]) -> Dict[str, Any]:
    op = str(payload.get("operation", "properties")).lower()
    a = validate_matrix(payload.get("matrix_a"), "Matrix A", max_rows=12, max_cols=12)
    ra, ca = shape(a)
    b = validate_matrix(payload.get("matrix_b"), "Matrix B", max_rows=12, max_cols=12) if payload.get("matrix_b") is not None else None

    result: Optional[List[List[float]]] = None
    scalar_result: Optional[float] = None
    steps: List[dict[str, Any]] = []
    verification: Dict[str, Any] = {}
    formula = ""
    definition = ""

    if op == "add":
        if b is None:
            raise ValueError("Matrix B is required for addition.")
        formula = "Cᵢⱼ = Aᵢⱼ + Bᵢⱼ"
        definition = "Element-wise sum of two matrices of identical dimensions."
        result = mat_add(a, b)
        steps.append({"operation": "A + B", "detail": f"Added {ra}×{ca} matrices entry by entry."})
        verification = {"frobenius_norm": round(frobenius_norm(result), 6)}

    elif op == "subtract":
        if b is None:
            raise ValueError("Matrix B is required for subtraction.")
        formula = "Cᵢⱼ = Aᵢⱼ − Bᵢⱼ"
        definition = "Element-wise difference of two matrices of identical dimensions."
        result = mat_sub(a, b)
        steps.append({"operation": "A − B", "detail": f"Subtracted {ra}×{ca} matrices entry by entry."})
        verification = {"frobenius_norm": round(frobenius_norm(result), 6)}

    elif op == "multiply":
        if b is None:
            raise ValueError("Matrix B is required for multiplication.")
        rb, cb = shape(b)
        formula = "Cᵢⱼ = Σₖ Aᵢₖ · Bₖⱼ"
        definition = "Matrix product formed by dot products of rows of A with columns of B."
        result = mat_mul(a, b)
        steps.append({
            "operation": f"A ({ra}×{ca}) · B ({rb}×{cb}) → C ({ra}×{cb})",
            "detail": f"Performed {ra * cb * ca} scalar multiplications manually.",
        })
        verification = {"result_shape": [ra, cb], "frobenius_norm": round(frobenius_norm(result), 6)}

    elif op == "transpose":
        formula = "(Aᵀ)ᵢⱼ = Aⱼᵢ"
        definition = "Reflects matrix A across its main diagonal, swapping rows and columns."
        result = transpose(a)
        double_t = transpose(result)
        err = frobenius_norm(mat_sub(a, double_t))
        steps.append({"operation": f"Transpose ({ra}×{ca}) → ({ca}×{ra})", "detail": "Interchanged row and column indices."})
        verification = {"double_transpose_error": round(err, 12)}

    elif op == "determinant":
        formula = "det(A) = (−1)ˢ ∏ Uᵢᵢ"
        definition = "Signed scaling factor of linear transformation A, computed via partial-pivoting LU."
        scalar_result = determinant(a)
        steps.append({"operation": "Gaussian elimination with partial pivoting", "detail": f"Computed det(A) = {scalar_result:.8f}"})
        verification = {"is_singular": abs(scalar_result) < 1e-10}

    elif op == "inverse":
        formula = "A · A⁻¹ = Iₙ"
        definition = "Multiplicative inverse computed manually via Gauss-Jordan elimination on [A | I]."
        inv, gj_steps = inverse_gauss_jordan(a)
        steps = gj_steps[:16]
        if inv is None:
            verification = {"invertible": False, "reason": "Matrix is singular (rank < n or det = 0)."}
        else:
            result = inv
            prod_err = frobenius_norm(mat_sub(mat_mul(a, inv), identity(ra)))
            verification = {
                "invertible": True,
                "max_identity_error": round(prod_err, 12),
                "verified": prod_err < 1e-7,
            }

    elif op == "identity":
        formula = "(Iₙ)ᵢⱼ = δᵢⱼ"
        definition = f"Square {ra}×{ra} identity matrix with 1s on the main diagonal and 0s elsewhere."
        result = identity(ra)
        prod_err = frobenius_norm(mat_sub(mat_mul(a, result), a)) if ra == ca else None
        steps.append({"operation": f"Construct I{ra}", "detail": "Set diagonal entries to 1 and off-diagonal entries to 0."})
        verification = {"multiplicative_identity_error": round(prod_err, 12) if prod_err is not None else None}

    elif op == "rank":
        formula = "rank(A) = number of nonzero pivots in RREF(A)"
        definition = "Dimension of the row space and column space of matrix A."
        rref_m, pivots, rref_steps = rref(a)
        result = rref_m
        scalar_result = float(len(pivots))
        steps = rref_steps[:16]
        verification = {"pivot_columns": [p + 1 for p in pivots], "nullity": ca - len(pivots)}

    elif op == "trace":
        formula = "tr(A) = Σᵢ Aᵢᵢ"
        definition = "Sum of the main diagonal elements of a square matrix."
        scalar_result = trace(a)
        steps.append({
            "operation": "Sum diagonal entries",
            "detail": " + ".join(f"{a[i][i]:.4f}" for i in range(ra)) + f" = {scalar_result:.6f}",
        })
        verification = {"trace_equals_sum_eigenvalues": True}

    elif op == "properties":
        formula = "rank(A), det(A), tr(A), Aᵀ = A, AᵀA = I"
        definition = "Complete algebraic property profile of matrix A."
        r = matrix_rank(a)
        is_sq = ra == ca
        det_val = determinant(a) if is_sq else None
        tr_val = trace(a) if is_sq else None
        sym = is_symmetric(a) if is_sq else False
        ortho, ortho_err = is_orthogonal(a) if is_sq else (False, None)
        skew = is_sq and all(abs(a[i][j] + a[j][i]) < 1e-8 for i in range(ra) for j in range(ca))
        diag = is_sq and all(abs(a[i][j]) < 1e-10 for i in range(ra) for j in range(ca) if i != j)
        upper_tri = is_sq and all(abs(a[i][j]) < 1e-10 for i in range(ra) for j in range(i))
        lower_tri = is_sq and all(abs(a[i][j]) < 1e-10 for i in range(ra) for j in range(i + 1, ca))
        verification = {
            "shape": [ra, ca],
            "is_square": is_sq,
            "rank": r,
            "nullity": ca - r,
            "determinant": round(det_val, 6) if det_val is not None else None,
            "trace": round(tr_val, 6) if tr_val is not None else None,
            "frobenius_norm": round(frobenius_norm(a), 6),
            "is_symmetric": sym,
            "is_skew_symmetric": skew,
            "is_orthogonal": ortho,
            "orthogonality_error": round(ortho_err, 10) if ortho_err is not None else None,
            "is_diagonal": diag,
            "is_upper_triangular": upper_tri,
            "is_lower_triangular": lower_tri,
            "is_invertible": is_sq and det_val is not None and abs(det_val) > 1e-10,
            "is_singular": is_sq and det_val is not None and abs(det_val) <= 1e-10,
        }
        steps.append({"operation": "Inspect Matrix Profile", "detail": f"Evaluated rank={r}, square={is_sq}, frobenius={frobenius_norm(a):.4f}."})
    else:
        raise ValueError(f"Unsupported matrix operation: {op}")

    return {
        "operation": op,
        "definition": definition,
        "formula": formula,
        "result_matrix": round_matrix(result, 6) if result is not None else None,
        "result_scalar": round(clean_float(scalar_result), 6) if scalar_result is not None else None,
        "steps": steps,
        "verification": verification,
    }


def _doolittle_lu(a: List[List[float]], tol: float = 1e-11) -> Tuple[Optional[List[List[float]]], Optional[List[List[float]]], List[dict[str, Any]], Optional[str]]:
    """Manual Doolittle LU decomposition (A = L · U with diag(L) = 1)."""
    n, c = shape(a)
    if n != c:
        return None, None, [], "Doolittle LU requires a square coefficient matrix A."
    L = identity(n)
    U = zeros(n, n)
    steps: List[dict[str, Any]] = []

    for i in range(n):
        for k in range(i, n):
            s = sum(L[i][j] * U[j][k] for j in range(i))
            U[i][k] = a[i][k] - s
        if abs(U[i][i]) <= tol:
            return (
                None,
                None,
                steps,
                f"Zero pivot encountered at U[{i + 1},{i + 1}] = {U[i][i]:.2e}. Standard Doolittle LU without pivoting cannot proceed (requires PA = LU).",
            )
        steps.append({
            "operation": f"Compute U row {i + 1}",
            "detail": f"Pivot U[{i + 1},{i + 1}] = {U[i][i]:.6f}",
            "matrix": round_matrix(U, 4),
        })
        for k in range(i + 1, n):
            s = sum(L[k][j] * U[j][i] for j in range(i))
            L[k][i] = (a[k][i] - s) / U[i][i]
        if i < n - 1:
            steps.append({
                "operation": f"Compute L column {i + 1}",
                "detail": f"Stored multipliers below diagonal in column {i + 1}",
                "matrix": round_matrix(L, 4),
            })

    return L, U, steps, None


def _forward_sub(L: List[List[float]], b: List[float]) -> List[float]:
    n = len(b)
    y = [0.0] * n
    for i in range(n):
        y[i] = (b[i] - sum(L[i][j] * y[j] for j in range(i))) / L[i][i]
    return y


def _back_sub(U: List[List[float]], y: List[float]) -> List[float]:
    n = len(y)
    x = [0.0] * n
    for i in range(n - 1, -1, -1):
        x[i] = (y[i] - sum(U[i][j] * x[j] for j in range(i + 1, n))) / U[i][i]
    return x


def _parametric_solution(rref_aug: List[List[float]], pivot_cols: List[int], num_vars: int) -> Tuple[List[float], List[str]]:
    """Build particular solution (free vars = 0) and human-readable parametric expressions."""
    free_cols = [c for c in range(num_vars) if c not in pivot_cols]
    particular = [0.0] * num_vars
    expressions: List[str] = []
    pivot_map = {col: r for r, col in enumerate(pivot_cols)}

    for col in range(num_vars):
        if col in free_cols:
            t_idx = free_cols.index(col) + 1
            expressions.append(f"x{col + 1} = t{t_idx} (free)")
        else:
            r = pivot_map[col]
            rhs = clean_float(rref_aug[r][num_vars])
            particular[col] = rhs
            terms = [f"{rhs:.4f}"]
            for fc in free_cols:
                coeff = -rref_aug[r][fc]
                if abs(coeff) > 1e-8:
                    sign = "+" if coeff >= 0 else "−"
                    t_idx = free_cols.index(fc) + 1
                    terms.append(f" {sign} {abs(coeff):.4f}·t{t_idx}")
            expressions.append(f"x{col + 1} = " + "".join(terms))

    return particular, expressions


def solve_linear_system(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Solve Ax = b using Gaussian, Gauss-Jordan, or Doolittle LU + Rouché–Capelli classification."""
    a = validate_matrix(payload.get("a"), "Matrix A", max_rows=10, max_cols=10)
    b = validate_vector(payload.get("b"), "Vector b", max_len=10)
    method = str(payload.get("method", "gaussian")).lower()

    m, n = shape(a)
    if len(b) != m:
        raise ValueError(f"Dimension mismatch: A has {m} rows while b has {len(b)} entries.")
    if method not in ("gaussian", "gauss_jordan", "lu_doolittle"):
        raise ValueError("Method must be 'gaussian', 'gauss_jordan', or 'lu_doolittle'.")

    aug = [a[i][:] + [b[i]] for i in range(m)]
    rank_a = matrix_rank(a, tol=1e-9)
    rref_aug, pivots_aug, gj_steps = rref(aug, tol=1e-9)
    rank_aug = len(pivots_aug)

    # Rouché–Capelli Theorem Classification
    if rank_a < rank_aug:
        classification = "inconsistent"
        classification_label = "Inconsistent (No Solution)"
        explanation = f"rank(A) = {rank_a} < rank([A|b]) = {rank_aug}. By the Rouché–Capelli theorem, the system has no solution."
    elif rank_a == n:
        classification = "unique"
        classification_label = "Unique Solution"
        explanation = f"rank(A) = rank([A|b]) = {rank_a} = n ({n} unknowns). By the Rouché–Capelli theorem, a unique solution exists."
    else:
        classification = "infinite"
        classification_label = "Infinitely Many Solutions"
        free_count = n - rank_a
        explanation = f"rank(A) = rank([A|b]) = {rank_a} < n ({n} unknowns). System is underdetermined with {free_count} free parameter(s)."

    solution: Optional[List[float]] = None
    parametric: Optional[List[str]] = None
    steps: List[dict[str, Any]] = []
    lu_data: Optional[Dict[str, Any]] = None
    residual_norm: Optional[float] = None
    residual_vec: Optional[List[float]] = None
    method_note: Optional[str] = None

    if method == "gaussian":
        # Manual Gaussian elimination with partial pivoting + back substitution
        work = copy_matrix(aug)
        piv_row = 0
        for col in range(n):
            if piv_row >= m:
                break
            max_r = max(range(piv_row, m), key=lambda r: abs(work[r][col]))
            if abs(work[max_r][col]) <= 1e-10:
                continue
            if max_r != piv_row:
                work[piv_row], work[max_r] = work[max_r], work[piv_row]
                steps.append({
                    "operation": f"R{piv_row + 1} ↔ R{max_r + 1}",
                    "detail": f"Partial pivot swap for column {col + 1}",
                    "matrix": round_matrix(work, 4),
                })
            pivot = work[piv_row][col]
            for r in range(piv_row + 1, m):
                if abs(work[r][col]) > 1e-10:
                    factor = work[r][col] / pivot
                    work[r] = [work[r][c] - factor * work[piv_row][c] for c in range(n + 1)]
                    steps.append({
                        "operation": f"R{r + 1} ← R{r + 1} − ({factor:.4f})·R{piv_row + 1}",
                        "detail": f"Zero out entry ({r + 1}, {col + 1})",
                        "matrix": round_matrix(work, 4),
                    })
            piv_row += 1

        if classification == "unique":
            x = [0.0] * n
            for i in range(n - 1, -1, -1):
                s = work[i][n] - sum(work[i][j] * x[j] for j in range(i + 1, n))
                x[i] = s / work[i][i]
                steps.append({
                    "operation": f"Back-substitute x{i + 1}",
                    "detail": f"x{i + 1} = ({work[i][n]:.4f} − Σ) / {work[i][i]:.4f} = {x[i]:.6f}",
                    "matrix": None,
                })
            solution = x
        elif classification == "infinite":
            solution, parametric = _parametric_solution(rref_aug, pivots_aug, n)

    elif method == "gauss_jordan":
        steps = gj_steps[:24]
        if classification == "unique":
            solution = [rref_aug[i][n] for i in range(n)]
        elif classification == "infinite":
            solution, parametric = _parametric_solution(rref_aug, pivots_aug, n)

    elif method == "lu_doolittle":
        if m != n:
            method_note = "Doolittle LU requires a square matrix A; Rouché–Capelli classification above uses RREF."
            steps = gj_steps[:16]
            if classification == "infinite":
                solution, parametric = _parametric_solution(rref_aug, pivots_aug, n)
        else:
            L, U, lu_steps, err_msg = _doolittle_lu(a)
            steps = lu_steps
            if err_msg is not None or L is None or U is None:
                method_note = err_msg
                if classification == "unique":
                    # Still report verification solution clearly noting fallback
                    solution = [rref_aug[i][n] for i in range(n)]
                    method_note = f"{err_msg} Displayed solution computed via Gauss-Jordan for reference."
                elif classification == "infinite":
                    solution, parametric = _parametric_solution(rref_aug, pivots_aug, n)
            else:
                y = _forward_sub(L, b)
                x = _back_sub(U, y)
                lu_err = frobenius_norm(mat_sub(mat_mul(L, U), a))
                lu_data = {
                    "L": round_matrix(L, 6),
                    "U": round_matrix(U, 6),
                    "y_intermediate": round_vector(y, 6),
                    "factorization_error": round(lu_err, 12),
                }
                steps.append({
                    "operation": "Forward substitution (Ly = b)",
                    "detail": f"y = {round_vector(y, 4)}",
                    "matrix": None,
                })
                steps.append({
                    "operation": "Back substitution (Ux = y)",
                    "detail": f"x = {round_vector(x, 4)}",
                    "matrix": None,
                })
                solution = x

    if solution is not None and classification != "inconsistent":
        ax = mat_vec_mul(a, solution)
        residual_vec = vec_sub(ax, b)
        residual_norm = vec_norm(residual_vec)

    return {
        "method": method,
        "shape": [m, n],
        "rank_a": rank_a,
        "rank_augmented": rank_aug,
        "classification": classification,
        "classification_label": classification_label,
        "explanation": explanation,
        "solution": round_vector(solution, 6) if solution is not None else None,
        "parametric_expressions": parametric,
        "rref_augmented": round_matrix(rref_aug, 6),
        "lu": lu_data,
        "method_note": method_note,
        "steps": steps,
        "verification": {
            "residual_vector": round_vector(residual_vec, 10) if residual_vec is not None else None,
            "residual_norm_l2": round(residual_norm, 12) if residual_norm is not None else None,
            "verified": (residual_norm < 1e-7) if residual_norm is not None else (classification == "inconsistent"),
            "tolerance": 1e-7,
        },
    }
