"""Real automated mathematical verification suite (unittest & pytest compatible).

Every test computes actual residuals and invariants dynamically in Python.
No fabricated pass counts or hardcoded results are ever returned.
"""

from __future__ import annotations

import math
import time
import unittest
from typing import Any, Dict, List

from math_engine.dataset import analyze_dataset, generate_synthetic_cohort, parse_csv_dataset
from math_engine.eigen_svd import compute_eigen, compute_svd_analysis, manual_svd
from math_engine.matrices_solver import compute_matrix_operation, solve_linear_system
from math_engine.modelling import aberth_ehrlich_roots, compute_polynomial_regression, horner_eval
from math_engine.primitives import (
    determinant,
    frobenius_norm,
    identity,
    mat_mul,
    mat_sub,
    transpose,
)
from math_engine.transformations import compute_transformation
from math_engine.vectors import compute_vector_lab


class TestMediatrixMathEngine(unittest.TestCase):
    def test_synthetic_cohort_dimensions_and_correlation(self) -> None:
        cohort = generate_synthetic_cohort(60)
        self.assertEqual(len(cohort["records"]), 60)
        self.assertEqual(len(cohort["features"]), 7)
        res = analyze_dataset(cohort["records"], cohort["features"], normalization="zscore")
        self.assertEqual(res["dimensions"], {"rows": 60, "cols": 7})
        self.assertTrue(res["verification"]["correlation_diagonal_check"])
        self.assertLess(res["verification"]["zscore_mean_check"], 1e-3)

    def test_csv_missing_value_validation(self) -> None:
        sample = "ID,Age,Glucose\nP1,45,100\nP2,,110\nP3,50,120"
        parsed = parse_csv_dataset(sample)
        self.assertEqual(parsed["total_missing"], 1)
        analyzed = analyze_dataset(parsed["records"], parsed["features"], imputation="mean")
        self.assertEqual(analyzed["missing_report"]["Age"], 1)

    def test_vector_orthogonality_cross_and_projection(self) -> None:
        res = compute_vector_lab({"u": [1, 0, 0], "v": [0, 2, 0], "scalar": 3})
        self.assertTrue(res["is_orthogonal"])
        self.assertAlmostEqual(res["angle_deg"], 90.0, places=5)
        self.assertEqual(res["cross_product"], [0.0, 0.0, 2.0])
        self.assertEqual(res["cross_orthogonality_check"]["u_dot_cross"], 0.0)
        self.assertTrue(res["linear_independence"]["is_independent"])

    def test_matrix_inverse_and_singularity(self) -> None:
        res = compute_matrix_operation({
            "operation": "inverse",
            "matrix_a": [[4, 7], [2, 6]],
        })
        self.assertTrue(res["verification"]["invertible"])
        self.assertLess(res["verification"]["max_identity_error"], 1e-9)

        sing = compute_matrix_operation({
            "operation": "inverse",
            "matrix_a": [[1, 2], [2, 4]],
        })
        self.assertFalse(sing["verification"]["invertible"])

    def test_linear_solver_all_three_methods_unique(self) -> None:
        A = [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]]
        b = [8, -11, -3]
        for method in ("gaussian", "gauss_jordan", "lu_doolittle"):
            res = solve_linear_system({"a": A, "b": b, "method": method})
            self.assertEqual(res["classification"], "unique")
            self.assertLess(res["verification"]["residual_norm_l2"], 1e-8)
            for got, exp in zip(res["solution"], [2.0, 3.0, -1.0]):
                self.assertAlmostEqual(got, exp, places=5)

    def test_rouche_capelli_infinite_and_inconsistent(self) -> None:
        inf_res = solve_linear_system({
            "a": [[1, 2, 1], [2, 4, 2]],
            "b": [3, 6],
            "method": "gauss_jordan",
        })
        self.assertEqual(inf_res["classification"], "infinite")
        self.assertEqual(inf_res["rank_a"], 1)
        self.assertEqual(inf_res["rank_augmented"], 1)

        inc_res = solve_linear_system({
            "a": [[1, 1], [2, 2]],
            "b": [1, 5],
            "method": "gaussian",
        })
        self.assertEqual(inc_res["classification"], "inconsistent")
        self.assertLess(inc_res["rank_a"], inc_res["rank_augmented"])

    def test_transformation_orthogonality_and_reflection(self) -> None:
        rot = compute_transformation({
            "dimension": 2,
            "operations": [{"type": "rotation", "angle_deg": 45}],
        })
        self.assertTrue(rot["is_orthogonal"])
        self.assertAlmostEqual(rot["determinant"], 1.0, places=5)
        self.assertFalse(rot["orientation_reversed"])

        ref = compute_transformation({
            "dimension": 2,
            "operations": [{"type": "reflection", "axis": "x"}],
        })
        self.assertAlmostEqual(ref["determinant"], -1.0, places=5)
        self.assertTrue(ref["orientation_reversed"])

        vol = compute_transformation({
            "dimension": 3,
            "operations": [{"type": "scaling", "sx": 2, "sy": 3, "sz": 4}],
        })
        self.assertAlmostEqual(vol["determinant"], 24.0, places=5)

    def test_jacobi_eigen_symmetric_verification(self) -> None:
        A = [[4, 1, -2], [1, 2, 0], [-2, 0, 3]]
        res = compute_eigen({"matrix": A})
        self.assertTrue(res["verification"]["verified"])
        self.assertLess(res["verification"]["max_eigen_residual"], 1e-8)
        self.assertLess(res["verification"]["reconstruction_error_frob"], 1e-8)
        self.assertLess(res["verification"]["orthogonality_error_frob"], 1e-8)
        self.assertLess(res["verification"]["trace_check_diff"], 1e-8)

    def test_manual_svd_on_medical_cohort(self) -> None:
        cohort = generate_synthetic_cohort(60)
        ds = analyze_dataset(cohort["records"], cohort["features"], normalization="zscore")
        res = compute_svd_analysis({"matrix": ds["normalized_matrix"], "rank_k": 3})
        self.assertTrue(res["verification"]["verified"])
        self.assertLess(res["verification"]["full_reconstruction_error"], 1e-6)
        self.assertLess(res["verification"]["u_orthogonality_error"], 1e-6)
        self.assertLess(res["verification"]["v_orthogonality_error"], 1e-6)
        self.assertGreater(res["retained_energy_pct"], 50.0)

    def test_polynomial_regression_horner_and_aberth(self) -> None:
        xs = [-2, -1, 0, 1, 2, 3]
        ys = [2 * x * x - 3 * x + 1 for x in xs]
        reg = compute_polynomial_regression({"x": xs, "y": ys, "degree": 2, "eval_x": 4})
        self.assertAlmostEqual(reg["metrics"]["r_squared"], 1.0, places=6)
        self.assertAlmostEqual(reg["metrics"]["rmse"], 0.0, places=6)
        self.assertAlmostEqual(reg["horner"]["p_x"], 21.0, places=5)

        roots = aberth_ehrlich_roots([1, -6, 11, -6])
        real_roots = sorted(r["real"] for r in roots["roots"])
        for got, exp in zip(real_roots, [1.0, 2.0, 3.0]):
            self.assertAlmostEqual(got, exp, places=6)
        self.assertLess(roots["max_residual"], 1e-8)

    def test_dimension_mismatch_and_invalid_input_guards(self) -> None:
        with self.assertRaises(ValueError):
            compute_matrix_operation({
                "operation": "multiply",
                "matrix_a": [[1, 2], [3, 4]],
                "matrix_b": [[1, 2, 3]],
            })
        with self.assertRaises(ValueError):
            compute_vector_lab({"u": [1, 2], "v": [1, 2, 3]})
        with self.assertRaises(ValueError):
            compute_polynomial_regression({"x": [1, 2], "y": [1, 2], "degree": 3})


def run_structured_verification() -> Dict[str, Any]:
    """Execute real live checks and return detailed numerical evidence for the Verification Centre."""
    checks: List[Dict[str, Any]] = []

    def execute_check(
        check_id: str,
        category: str,
        name: str,
        fn,
        tolerance: float,
    ) -> None:
        t0 = time.perf_counter()
        try:
            measured_error, detail = fn()
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            passed = measured_error <= tolerance
            checks.append({
                "id": check_id,
                "category": category,
                "name": name,
                "status": "passed" if passed else "failed",
                "measured_error": round(float(measured_error), 14),
                "tolerance": tolerance,
                "duration_ms": round(elapsed_ms, 3),
                "detail": detail,
            })
        except Exception as exc:
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            checks.append({
                "id": check_id,
                "category": category,
                "name": name,
                "status": "failed",
                "measured_error": None,
                "tolerance": tolerance,
                "duration_ms": round(elapsed_ms, 3),
                "detail": f"Exception: {exc}",
            })

    # 1. Dataset & Correlation Symmetry
    def chk_dataset():
        cohort = generate_synthetic_cohort(60)
        ds = analyze_dataset(cohort["records"], cohort["features"], normalization="zscore")
        err = max(ds["verification"]["correlation_symmetry_max_err"], ds["verification"]["zscore_mean_check"])
        return err, f"60×7 cohort normalized; max correlation symmetry & mean error = {err:.2e}"

    # 2. Vector Cauchy-Schwarz & Cross Orthogonality
    def chk_vector():
        r = compute_vector_lab({"u": [3, -2, 5], "v": [1, 4, -1]})
        e = max(abs(r["cross_orthogonality_check"]["u_dot_cross"]), abs(r["cross_orthogonality_check"]["v_dot_cross"]), abs(r["projection"]["orthogonality_residual"]))
        return e, f"u·(u×v), v·(u×v), and (u−proj)·v residuals max = {e:.2e}"

    # 3. Matrix Inverse Identity A·A⁻¹ = I
    def chk_inverse():
        A = [[2, -1, 0], [-1, 2, -1], [0, -1, 2]]
        r = compute_matrix_operation({"operation": "inverse", "matrix_a": A})
        e = r["verification"]["max_identity_error"]
        return e, f"‖A·A⁻¹ − I‖_F on 3×3 tridiagonal matrix = {e:.2e}"

    # 4. Gaussian Elimination Residual
    def chk_gauss():
        r = solve_linear_system({"a": [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], "b": [8, -11, -3], "method": "gaussian"})
        e = r["verification"]["residual_norm_l2"]
        return e, f"‖Ax − b‖₂ = {e:.2e}, solution = {r['solution']}"

    # 5. Gauss-Jordan Residual
    def chk_gj():
        r = solve_linear_system({"a": [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], "b": [8, -11, -3], "method": "gauss_jordan"})
        e = r["verification"]["residual_norm_l2"]
        return e, f"‖Ax − b‖₂ = {e:.2e}, Rouché–Capelli = {r['classification_label']}"

    # 6. Doolittle LU Factorization & Residual
    def chk_lu():
        r = solve_linear_system({"a": [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], "b": [8, -11, -3], "method": "lu_doolittle"})
        e = max(r["lu"]["factorization_error"], r["verification"]["residual_norm_l2"])
        return e, f"max(‖LU − A‖_F, ‖Ax − b‖₂) = {e:.2e}"

    # 7. Rouché–Capelli Edge Case (Inconsistent + Infinite)
    def chk_rc_edge():
        inc = solve_linear_system({"a": [[1, 1], [2, 2]], "b": [1, 5], "method": "gaussian"})
        inf = solve_linear_system({"a": [[1, 2, 1], [2, 4, 2]], "b": [3, 6], "method": "gauss_jordan"})
        ok = inc["classification"] == "inconsistent" and inf["classification"] == "infinite"
        return (0.0 if ok else 1.0), f"Inconsistent rank ({inc['rank_a']}<{inc['rank_augmented']}); Infinite rank ({inf['rank_a']}={inf['rank_augmented']}<3)"

    # 8. Orthogonal Transformation Check
    def chk_transform():
        r = compute_transformation({"dimension": 3, "operations": [{"type": "rotation", "axis": "y", "angle_deg": 37}, {"type": "rotation", "axis": "z", "angle_deg": -24}]})
        e = max(r["orthogonality_error"], abs(r["determinant"] - 1.0))
        return e, f"Composite 3D rotation: det = {r['determinant']:.8f}, ‖QᵀQ − I‖_F = {e:.2e}"

    # 9. Jacobi Eigenvalue Decomposition
    def chk_eigen():
        A = [[4, 1, -2], [1, 2, 0], [-2, 0, 3]]
        r = compute_eigen({"matrix": A})
        e = max(r["verification"]["max_eigen_residual"], r["verification"]["reconstruction_error_frob"], r["verification"]["orthogonality_error_frob"])
        return e, f"max(‖Av−λv‖, ‖A−PDPᵀ‖_F, ‖PᵀP−I‖_F) = {e:.2e}"

    # 10. Manual SVD on 60×7 Cohort
    def chk_svd():
        cohort = generate_synthetic_cohort(60)
        ds = analyze_dataset(cohort["records"], cohort["features"], normalization="zscore")
        r = compute_svd_analysis({"matrix": ds["normalized_matrix"], "rank_k": 3})
        e = max(r["verification"]["full_reconstruction_error"], r["verification"]["u_orthogonality_error"], r["verification"]["v_orthogonality_error"])
        return e, f"60×7 cohort: ‖A−UΣVᵀ‖_F = {r['verification']['full_reconstruction_error']:.2e}, k=3 energy = {r['retained_energy_pct']:.2f}%"

    # 11. Polynomial Regression & Horner Evaluation
    def chk_poly():
        xs = [-3, -2, -1, 0, 1, 2, 3]
        ys = [0.5 * x**3 - x**2 + 2 * x - 1 for x in xs]
        r = compute_polynomial_regression({"x": xs, "y": ys, "degree": 3, "eval_x": 2.5})
        expected = 0.5 * 2.5**3 - 2.5**2 + 2 * 2.5 - 1
        e = max(r["metrics"]["rmse"], abs(r["horner"]["p_x"] - expected), r["metrics"]["normal_eq_residual"])
        return e, f"Cubic recovery RMSE = {r['metrics']['rmse']:.2e}, Horner p(2.5) error = {abs(r['horner']['p_x'] - expected):.2e}"

    # 12. Aberth–Ehrlich Root Residual (Mixed Real & Complex Roots)
    def chk_roots():
        # (x-2)(x+1)(x^2+1) = x^4 - x^3 - x^2 - x - 2
        r = aberth_ehrlich_roots([1, -1, -1, -1, -2])
        e = r["max_residual"]
        return e, f"Degree-4 mixed real/complex roots converged in {r['iterations']} iters; max |p(r)| = {e:.2e}"

    # 13. Singular Matrix Guard
    def chk_singular_guard():
        r = compute_matrix_operation({"operation": "inverse", "matrix_a": [[1, 2, 3], [4, 5, 6], [7, 8, 9]]})
        ok = (r["verification"]["invertible"] is False)
        return (0.0 if ok else 1.0), "Singular 3×3 matrix cleanly detected without division-by-zero crash."

    # 14. Input Validation Guard
    def chk_validation_guard():
        caught = 0
        try:
            compute_matrix_operation({"operation": "multiply", "matrix_a": [[1, 2]], "matrix_b": [[1, 2]]})
        except ValueError:
            caught += 1
        try:
            compute_vector_lab({"u": [1, 2], "v": [1, 2, 3]})
        except ValueError:
            caught += 1
        try:
            solve_linear_system({"a": [[1, 2]], "b": [1, 2, 3], "method": "gaussian"})
        except ValueError:
            caught += 1
        ok = caught == 3
        return (0.0 if ok else 1.0), f"Rejected {caught}/3 invalid dimension test payloads cleanly."

    execute_check("V-01", "Data Analysis", "60×7 Cohort Normalization & Correlation Symmetry", chk_dataset, 1e-3)
    execute_check("V-02", "Vector Lab", "Cross Product & Projection Orthogonality", chk_vector, 1e-9)
    execute_check("V-03", "Matrix Lab", "Gauss-Jordan Inverse Identity (A·A⁻¹ = I)", chk_inverse, 1e-8)
    execute_check("V-04", "Linear Solver", "Gaussian Elimination Residual ‖Ax − b‖₂", chk_gauss, 1e-8)
    execute_check("V-05", "Linear Solver", "Gauss-Jordan Elimination Residual ‖Ax − b‖₂", chk_gj, 1e-8)
    execute_check("V-06", "Linear Solver", "Doolittle LU Factorization & Residual", chk_lu, 1e-8)
    execute_check("V-07", "Linear Solver", "Rouché–Capelli Edge Cases (Infinite/Inconsistent)", chk_rc_edge, 0.0)
    execute_check("V-08", "Transformations", "Composite 3D Rotation Orthogonality & Determinant", chk_transform, 1e-6)
    execute_check("V-09", "Eigen Studio", "Jacobi Symmetric Eigen & Spectral Reconstruction", chk_eigen, 1e-7)
    execute_check("V-10", "SVD Studio", "Manual SVD on 60×7 Medical Cohort", chk_svd, 1e-6)
    execute_check("V-11", "Modelling", "Vandermonde Normal Equations & Horner Accuracy", chk_poly, 1e-6)
    execute_check("V-12", "Modelling", "Aberth–Ehrlich Real & Complex Root Residuals", chk_roots, 1e-8)
    execute_check("V-13", "Edge Cases", "Singular Matrix Detection & Safe Handling", chk_singular_guard, 0.0)
    execute_check("V-14", "Edge Cases", "Invalid Dimension Input Validation Guards", chk_validation_guard, 0.0)

    passed_count = sum(1 for c in checks if c["status"] == "passed")
    failed_count = len(checks) - passed_count
    total_ms = round(sum(c["duration_ms"] for c in checks), 3)

    return {
        "total": len(checks),
        "passed": passed_count,
        "failed": failed_count,
        "total_duration_ms": total_ms,
        "all_passed": failed_count == 0,
        "checks": checks,
    }


if __name__ == "__main__":
    unittest.main(verbosity=2)
