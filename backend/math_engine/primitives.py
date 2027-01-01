"""Manual IEEE-754 linear algebra primitives used across MEDIATRIX."""

from __future__ import annotations

import math
from typing import Any, List, Optional, Tuple

TOL = 1e-10
DISPLAY_TOL = 1e-12

Vector = List[float]
Matrix = List[List[float]]


def detect_optional_libraries() -> dict[str, bool]:
    """Report which optional scientific Python libraries are available."""
    status: dict[str, bool] = {}
    for pkg in ("numpy", "scipy", "pandas", "fastapi"):
        try:
            __import__(pkg)
            status[pkg] = True
        except Exception:
            status[pkg] = False
    return status


def clean_float(x: float, tol: float = DISPLAY_TOL) -> float:
    """Clamp negligible floating-point noise to exact 0.0."""
    if not math.isfinite(x):
        return x
    return 0.0 if abs(x) < tol else float(x)


def round_matrix(m: Matrix, digits: int = 6) -> Matrix:
    return [[round(clean_float(v), digits) for v in row] for row in m]


def round_vector(v: Vector, digits: int = 6) -> Vector:
    return [round(clean_float(x), digits) for x in v]


def validate_finite_number(val: Any, label: str = "value") -> float:
    if isinstance(val, bool):
        raise ValueError(f"Invalid numeric {label}: boolean received.")
    try:
        num = float(val)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Invalid numeric {label}: {val!r}") from exc
    if not math.isfinite(num):
        raise ValueError(f"Non-finite numeric {label}: {val!r}")
    return num


def validate_vector(v: Any, label: str = "vector", max_len: int = 20) -> Vector:
    if not isinstance(v, list) or len(v) == 0:
        raise ValueError(f"{label} must be a non-empty list of numbers.")
    if len(v) > max_len:
        raise ValueError(f"{label} length {len(v)} exceeds maximum allowed ({max_len}).")
    return [validate_finite_number(x, f"{label}[{i}]") for i, x in enumerate(v)]


def validate_matrix(
    m: Any, label: str = "matrix", max_rows: int = 20, max_cols: int = 20
) -> Matrix:
    if not isinstance(m, list) or len(m) == 0:
        raise ValueError(f"{label} must be a non-empty 2D list of numbers.")
    if len(m) > max_rows:
        raise ValueError(f"{label} row count {len(m)} exceeds maximum ({max_rows}).")
    if not isinstance(m[0], list) or len(m[0]) == 0:
        raise ValueError(f"{label} must contain non-empty row lists.")
    cols = len(m[0])
    if cols > max_cols:
        raise ValueError(f"{label} column count {cols} exceeds maximum ({max_cols}).")
    out: Matrix = []
    for r, row in enumerate(m):
        if not isinstance(row, list) or len(row) != cols:
            raise ValueError(f"{label} row {r} has inconsistent length (expected {cols}).")
        out.append([validate_finite_number(x, f"{label}[{r}][{c}]") for c, x in enumerate(row)])
    return out


def shape(m: Matrix) -> Tuple[int, int]:
    return (len(m), len(m[0]) if m else 0)


def zeros(rows: int, cols: int) -> Matrix:
    return [[0.0 for _ in range(cols)] for _ in range(rows)]


def identity(n: int) -> Matrix:
    return [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]


def copy_matrix(m: Matrix) -> Matrix:
    return [row[:] for row in m]


def transpose(m: Matrix) -> Matrix:
    rows, cols = shape(m)
    return [[m[r][c] for r in range(rows)] for c in range(cols)]


def mat_add(a: Matrix, b: Matrix) -> Matrix:
    ra, ca = shape(a)
    rb, cb = shape(b)
    if (ra, ca) != (rb, cb):
        raise ValueError(f"Dimension mismatch for addition: ({ra}×{ca}) vs ({rb}×{cb}).")
    return [[a[i][j] + b[i][j] for j in range(ca)] for i in range(ra)]


def mat_sub(a: Matrix, b: Matrix) -> Matrix:
    ra, ca = shape(a)
    rb, cb = shape(b)
    if (ra, ca) != (rb, cb):
        raise ValueError(f"Dimension mismatch for subtraction: ({ra}×{ca}) vs ({rb}×{cb}).")
    return [[a[i][j] - b[i][j] for j in range(ca)] for i in range(ra)]


def mat_mul(a: Matrix, b: Matrix) -> Matrix:
    ra, ca = shape(a)
    rb, cb = shape(b)
    if ca != rb:
        raise ValueError(f"Dimension mismatch for multiplication: ({ra}×{ca}) · ({rb}×{cb}).")
    res = zeros(ra, cb)
    for i in range(ra):
        for k in range(ca):
            aik = a[i][k]
            if aik == 0.0:
                continue
            row_b = b[k]
            row_r = res[i]
            for j in range(cb):
                row_r[j] += aik * row_b[j]
    return res


def mat_vec_mul(a: Matrix, v: Vector) -> Vector:
    ra, ca = shape(a)
    if ca != len(v):
        raise ValueError(f"Dimension mismatch: matrix ({ra}×{ca}) with vector length {len(v)}.")
    return [sum(a[i][j] * v[j] for j in range(ca)) for i in range(ra)]


def dot(u: Vector, v: Vector) -> float:
    if len(u) != len(v):
        raise ValueError(f"Vector dimension mismatch: {len(u)} vs {len(v)}.")
    return sum(a * b for a, b in zip(u, v))


def vec_norm(v: Vector) -> float:
    return math.sqrt(sum(x * x for x in v))


def vec_sub(u: Vector, v: Vector) -> Vector:
    if len(u) != len(v):
        raise ValueError(f"Vector dimension mismatch: {len(u)} vs {len(v)}.")
    return [a - b for a, b in zip(u, v)]


def frobenius_norm(m: Matrix) -> float:
    return math.sqrt(sum(v * v for row in m for v in row))


def max_abs_diff(a: Matrix, b: Matrix) -> float:
    ra, ca = shape(a)
    return max(abs(a[i][j] - b[i][j]) for i in range(ra) for j in range(ca))


def trace(m: Matrix) -> float:
    r, c = shape(m)
    if r != c:
        raise ValueError(f"Trace requires a square matrix; got ({r}×{c}).")
    return sum(m[i][i] for i in range(r))


def is_symmetric(m: Matrix, tol: float = 1e-8) -> bool:
    r, c = shape(m)
    if r != c:
        return False
    for i in range(r):
        for j in range(i + 1, c):
            if abs(m[i][j] - m[j][i]) > tol:
                return False
    return True


def is_orthogonal(m: Matrix, tol: float = 1e-7) -> Tuple[bool, float]:
    r, c = shape(m)
    if r != c:
        return (False, float("inf"))
    prod = mat_mul(transpose(m), m)
    err = frobenius_norm(mat_sub(prod, identity(r)))
    return (err < tol, err)


def rref(m: Matrix, tol: float = 1e-9) -> Tuple[Matrix, List[int], List[dict[str, Any]]]:
    """Compute Reduced Row Echelon Form with partial pivoting and step log."""
    a = copy_matrix(m)
    rows, cols = shape(a)
    pivot_cols: List[int] = []
    steps: List[dict[str, Any]] = []
    pivot_row = 0

    for col in range(cols):
        if pivot_row >= rows:
            break
        max_r = max(range(pivot_row, rows), key=lambda r: abs(a[r][col]))
        if abs(a[max_r][col]) <= tol:
            continue
        if max_r != pivot_row:
            a[pivot_row], a[max_r] = a[max_r], a[pivot_row]
            steps.append({
                "operation": f"R{pivot_row + 1} ↔ R{max_r + 1}",
                "detail": f"Partial pivot swap in column {col + 1}",
                "matrix": round_matrix(a, 4),
            })
        pivot_val = a[pivot_row][col]
        if abs(pivot_val - 1.0) > tol:
            a[pivot_row] = [v / pivot_val for v in a[pivot_row]]
            steps.append({
                "operation": f"R{pivot_row + 1} ← R{pivot_row + 1} / {pivot_val:.4f}",
                "detail": f"Scale pivot in row {pivot_row + 1}, col {col + 1} to 1",
                "matrix": round_matrix(a, 4),
            })
        for r in range(rows):
            if r != pivot_row and abs(a[r][col]) > tol:
                factor = a[r][col]
                a[r] = [a[r][c] - factor * a[pivot_row][c] for c in range(cols)]
                steps.append({
                    "operation": f"R{r + 1} ← R{r + 1} - ({factor:.4f})·R{pivot_row + 1}",
                    "detail": f"Eliminate entry at ({r + 1}, {col + 1})",
                    "matrix": round_matrix(a, 4),
                })
        pivot_cols.append(col)
        pivot_row += 1

    # Clean tiny residuals
    for r in range(rows):
        for c in range(cols):
            if abs(a[r][c]) <= tol:
                a[r][c] = 0.0

    return a, pivot_cols, steps


def matrix_rank(m: Matrix, tol: float = 1e-9) -> int:
    _, pivots, _ = rref(m, tol=tol)
    return len(pivots)


def determinant(m: Matrix, tol: float = 1e-12) -> float:
    """Compute determinant manually via Gaussian elimination with partial pivoting."""
    n, c = shape(m)
    if n != c:
        raise ValueError(f"Determinant requires a square matrix; got ({n}×{c}).")
    a = copy_matrix(m)
    det = 1.0
    swaps = 0
    for i in range(n):
        max_r = max(range(i, n), key=lambda r: abs(a[r][i]))
        if abs(a[max_r][i]) <= tol:
            return 0.0
        if max_r != i:
            a[i], a[max_r] = a[max_r], a[i]
            swaps += 1
        pivot = a[i][i]
        det *= pivot
        for r in range(i + 1, n):
            factor = a[r][i] / pivot
            for j in range(i, n):
                a[r][j] -= factor * a[i][j]
    return clean_float(-det if swaps % 2 else det, tol)


def inverse_gauss_jordan(m: Matrix, tol: float = 1e-10) -> Tuple[Optional[Matrix], List[dict[str, Any]]]:
    """Compute matrix inverse manually using Gauss-Jordan elimination on [A | I]."""
    n, c = shape(m)
    if n != c:
        raise ValueError(f"Inverse requires a square matrix; got ({n}×{c}).")
    aug = [m[i][:] + identity(n)[i] for i in range(n)]
    rref_aug, pivots, steps = rref(aug, tol=tol)
    if len(pivots) < n or pivots[-1] >= n:
        return None, steps
    inv = [row[n:] for row in rref_aug]
    return inv, steps


def solve_linear_basic(a: Matrix, b: Vector, tol: float = 1e-11) -> Vector:
    """Fast partial-pivoting Gaussian elimination solver for internal routines (e.g. normal eqs)."""
    n, c = shape(a)
    if n != c or len(b) != n:
        raise ValueError("Square matrix matching vector b required.")
    aug = [a[i][:] + [b[i]] for i in range(n)]
    for i in range(n):
        max_r = max(range(i, n), key=lambda r: abs(aug[r][i]))
        if abs(aug[max_r][i]) <= tol:
            raise ValueError("Coefficient matrix is singular or ill-conditioned.")
        if max_r != i:
            aug[i], aug[max_r] = aug[max_r], aug[i]
        pivot = aug[i][i]
        for r in range(i + 1, n):
            factor = aug[r][i] / pivot
            for j in range(i, n + 1):
                aug[r][j] -= factor * aug[i][j]
    x = [0.0] * n
    for i in range(n - 1, -1, -1):
        s = aug[i][n] - sum(aug[i][j] * x[j] for j in range(i + 1, n))
        x[i] = s / aug[i][i]
    return x


def modified_gram_schmidt(cols: List[Vector], tol: float = 1e-10) -> List[Vector]:
    """Orthonormalize a list of column vectors using Modified Gram-Schmidt."""
    basis: List[Vector] = []
    for v in cols:
        w = v[:]
        for q in basis:
            proj = dot(w, q)
            w = [w[i] - proj * q[i] for i in range(len(w))]
        norm = vec_norm(w)
        if norm > tol:
            basis.append([x / norm for x in w])
    return basis
