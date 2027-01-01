import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { mediatrixApi } from '../../lib/api';
import type { DatasetAnalysis, EigenResult, SvdResult } from '../../types/mediatrix';
import {
  ErrorNotice,
  MatrixView,
  MetricReadout,
  Panel,
  SectionHeader,
  SegmentedTabs,
  VerificationLabel,
} from '../ui/ScientificPrimitives';

function formatPoly(coeffs: number[]): string {
  const deg = coeffs.length - 1;
  return coeffs
    .map((c, idx) => {
      const p = deg - idx;
      if (Math.abs(c) < 1e-9 && idx > 0) return null;
      const sign = idx === 0 ? '' : c >= 0 ? ' + ' : ' − ';
      const val = idx === 0 ? c.toFixed(3) : Math.abs(c).toFixed(3);
      if (p === 0) return `${sign}${val}`;
      if (p === 1) return `${sign}${val}λ`;
      return `${sign}${val}λ^${p}`;
    })
    .filter(Boolean)
    .join('');
}

export function EigenSvdSection({ analysis }: { analysis: DatasetAnalysis | null }) {
  const [subTab, setSubTab] = useState<'svd' | 'eigen'>('svd');

  // Eigen state
  const [eigMat, setEigMat] = useState<number[][]>([
    [4, 1, -2],
    [1, 2, 0],
    [-2, 0, 3],
  ]);
  const [eigRes, setEigRes] = useState<EigenResult | null>(null);
  const [eigErr, setEigErr] = useState<string | null>(null);

  // SVD state — defaults to active 60×7 synthetic medical dataset!
  const [svdSource, setSvdSource] = useState<'cohort' | 'sample'>('cohort');
  const [rankK, setRankK] = useState<number>(3);
  const [svdRes, setSvdRes] = useState<SvdResult | null>(null);
  const [svdErr, setSvdErr] = useState<string | null>(null);

  const sampleSvdMatrix = [
    [3, 2, 2],
    [2, 3, -2],
    [1, 1, 0],
    [0, 2, 1],
  ];

  // Auto-run Eigen when matrix changes
  useEffect(() => {
    let cancelled = false;
    mediatrixApi
      .computeEigen(eigMat)
      .then((res) => {
        if (!cancelled) {
          setEigRes(res);
          setEigErr(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setEigErr(err instanceof Error ? err.message : 'Eigenvalue computation error.');
      });
    return () => {
      cancelled = true;
    };
  }, [eigMat]);

  // Auto-run SVD when cohort / rank changes
  useEffect(() => {
    const mat = svdSource === 'cohort' && analysis ? analysis.normalized_matrix : sampleSvdMatrix;
    const maxK = Math.min(mat.length, mat[0]?.length ?? 1);
    const safeK = Math.min(rankK, maxK);
    let cancelled = false;
    mediatrixApi
      .computeSvd(mat, safeK)
      .then((res) => {
        if (!cancelled) {
          setSvdRes(res);
          setSvdErr(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setSvdErr(err instanceof Error ? err.message : 'SVD computation error.');
      });
    return () => {
      cancelled = true;
    };
  }, [svdSource, rankK, analysis]);

  const loadCovarianceMatrix = () => {
    if (!analysis) return;
    setEigMat(analysis.covariance_matrix);
  };

  const updateEigCell = (r: number, c: number, raw: string) => {
    const v = Number(raw);
    if (!Number.isFinite(v)) return;
    const copy = eigMat.map((row) => [...row]);
    copy[r][c] = v;
    // Keep symmetric by mirroring for instant Jacobi feedback when editing off-diagonal
    if (r !== c) copy[c][r] = v;
    setEigMat(copy);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Section 05"
        title="Eigenvalue & SVD Studio"
        description="Compute eigenvalues, eigenvectors, and characteristic polynomials via manual Jacobi rotations. Explore Singular Value Decomposition (A = UΣVᵀ), cumulative energy, low-rank compression, and reconstruction error directly on the 60×7 medical dataset."
        actions={
          <SegmentedTabs
            value={subTab}
            onChange={setSubTab}
            options={[
              { value: 'svd', label: 'SVD Studio (60×7 Cohort)' },
              { value: 'eigen', label: 'Eigen Explorer (Jacobi)' },
            ]}
          />
        }
      />

      {subTab === 'svd' ? (
        <div className="space-y-6">
          <ErrorNotice message={svdErr} />

          <Panel
            title="Low-Rank SVD Control"
            subtitle="Manual thin SVD computed in Python via Jacobi eigendecomposition of AᵀA + Modified Gram-Schmidt"
            right={
              <SegmentedTabs
                value={svdSource}
                onChange={(next) => {
                  setSvdSource(next);
                  setRankK(next === 'cohort' ? 3 : 2);
                }}
                options={[
                  { value: 'cohort', label: `Medical Cohort (${analysis?.dimensions.rows ?? 60}×${analysis?.dimensions.cols ?? 7})` },
                  { value: 'sample', label: 'Sample Matrix (4×3)' },
                ]}
              />
            }
          >
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex-1 max-w-md">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">Retained Rank (k)</span>
                  <span className="font-mono text-cyan-300">
                    k = {svdRes?.retained_rank_k ?? rankK} / {svdRes?.economy_rank ?? 7}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={svdRes?.economy_rank ?? 7}
                  step={1}
                  value={Math.min(rankK, svdRes?.economy_rank ?? 7)}
                  onChange={(e) => setRankK(Number(e.target.value))}
                  className="med-slider mt-2 w-full"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
                  <span>k=1 (Max compression)</span>
                  <span>k={svdRes?.economy_rank ?? 7} (Exact)</span>
                </div>
              </div>

              {svdRes && (
                <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
                  <MetricReadout
                    label="Retained Energy"
                    value={`${svdRes.retained_energy_pct.toFixed(2)}%`}
                    tone="cyan"
                  />
                  <MetricReadout
                    label="Compression Ratio"
                    value={`${svdRes.compression.ratio.toFixed(2)}×`}
                    subtext={`${svdRes.compression.compressed_entries} / ${svdRes.compression.original_entries} floats`}
                  />
                  <MetricReadout
                    label="Relative Error"
                    value={`${svdRes.verification.low_rank_relative_error_pct.toFixed(2)}%`}
                    tone="amber"
                    subtext={`‖A − Aₖ‖_F = ${svdRes.verification.low_rank_reconstruction_error.toFixed(3)}`}
                  />
                  <MetricReadout
                    label="Full Recon Error"
                    value={svdRes.verification.full_reconstruction_error.toExponential(2)}
                    tone="emerald"
                  />
                </div>
              )}
            </div>
          </Panel>

          {svdRes && (
            <>
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <Panel
                  title="Singular Value Spectrum & Cumulative Energy"
                  subtitle="Scree bars show individual variance contribution; curve tracks cumulative retained energy"
                  className="xl:col-span-7"
                >
                  <div className="h-[270px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={svdRes.energy_curve} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                        <CartesianGrid stroke="#1A2538" strokeDasharray="3 3" />
                        <XAxis dataKey="component" stroke="#64748B" fontSize={11} />
                        <YAxis yAxisId="left" stroke="#64748B" fontSize={11} />
                        <YAxis yAxisId="right" orientation="right" domain={[0, 100]} stroke="#64748B" fontSize={11} unit="%" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0A111D',
                            border: '1px solid #1E2B40',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Bar yAxisId="left" dataKey="singular_value" name="Singular Value σᵢ" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                        <Line yAxisId="right" type="monotone" dataKey="cumulative_pct" name="Cumulative Energy %" stroke="#F59E0B" strokeWidth={2} dot={{ r: 3 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>

                <Panel
                  title="Independent Verification Metrics"
                  subtitle="Manual thin SVD invariants checked live in Python"
                  className="xl:col-span-5"
                >
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-[#1A2538] pb-2">
                      <span className="text-slate-400">Overall SVD Integrity</span>
                      <VerificationLabel passed={svdRes.verification.verified} passText="A ≈ UΣVᵀ Verified" />
                    </div>
                    <div className="flex items-center justify-between border-b border-[#1A2538] pb-2">
                      <span className="text-slate-400">‖A − UΣVᵀ‖_F (Full)</span>
                      <span className="font-mono text-emerald-300">{svdRes.verification.full_reconstruction_error.toExponential(2)}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-[#1A2538] pb-2">
                      <span className="text-slate-400">‖UᵀU − I‖_F</span>
                      <span className="font-mono text-slate-200">{svdRes.verification.u_orthogonality_error.toExponential(2)}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-[#1A2538] pb-2">
                      <span className="text-slate-400">‖VVᵀ − I‖_F</span>
                      <span className="font-mono text-slate-200">{svdRes.verification.v_orthogonality_error.toExponential(2)}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-[#1A2538] pb-2">
                      <span className="text-slate-400">Condition Number κ(A)</span>
                      <span className="font-mono text-slate-200">
                        {svdRes.verification.condition_number !== null ? svdRes.verification.condition_number.toFixed(4) : '∞'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Space Saving (Rank {svdRes.retained_rank_k})</span>
                      <span className={`font-mono ${svdRes.compression.space_saving_pct > 0 ? 'text-emerald-300' : 'text-slate-400'}`}>
                        {svdRes.compression.space_saving_pct.toFixed(2)}%
                      </span>
                    </div>
                    {svdRes.verification.numpy_cross_check.available ? (
                      <div className="rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300">
                        NumPy cross-check max |Δσ| = {svdRes.verification.numpy_cross_check.max_singular_value_diff?.toExponential(2)}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500">
                        NumPy not installed in this container — verified purely via manual Frobenius reconstruction &amp; orthonormality checks.
                      </div>
                    )}
                  </div>
                </Panel>
              </div>

              {/* Matrix Previews: Σ and Vᵀ + Low-Rank Comparison */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Panel title="Singular Matrix Σ (Diagonal)" subtitle={`First ${svdRes.economy_rank} singular values`}>
                  <MatrixView matrix={svdRes.sigma_matrix} digits={3} highlightDiag />
                </Panel>
                <Panel title="Right Singular Vectors (Vᵀ)" subtitle="Principal feature directions (rows correspond to σᵢ)">
                  <MatrixView matrix={svdRes.Vt} digits={3} />
                </Panel>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Panel title="Original Matrix A (Top Rows)" subtitle={svdRes.U_is_truncated ? `Showing first 12 of ${svdRes.shape[0]} rows` : `${svdRes.shape[0]}×${svdRes.shape[1]} matrix`}>
                  <MatrixView matrix={svdRes.original_preview} digits={3} />
                </Panel>
                <Panel title={`Low-Rank Approximation Aₖ (k = ${svdRes.retained_rank_k})`} subtitle="Reconstructed from Uₖ · Σₖ · Vₖᵀ">
                  <MatrixView matrix={svdRes.A_k_preview} digits={3} />
                </Panel>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <ErrorNotice message={eigErr} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <Panel
              title="Symmetric Matrix Input (A = Aᵀ)"
              subtitle="Edits mirror across the diagonal automatically to preserve symmetry for Jacobi rotations"
              className="xl:col-span-5"
              right={
                analysis && (
                  <button
                    type="button"
                    onClick={loadCovarianceMatrix}
                    className="cursor-pointer rounded border border-[#1E2B40] bg-[#0A111D] px-2.5 py-1.5 text-xs text-cyan-300 hover:border-cyan-500/50 whitespace-nowrap"
                  >
                    Import Cohort Covariance
                  </button>
                )
              }
            >
              <div className="overflow-x-auto">
                <div
                  className="inline-grid gap-1.5"
                  style={{ gridTemplateColumns: `repeat(${eigMat.length}, minmax(56px, 70px))` }}
                >
                  {eigMat.map((row, r) =>
                    row.map((val, c) => (
                      <input
                        key={`${r}-${c}`}
                        type="number"
                        step="0.5"
                        value={Number(val.toFixed(3))}
                        onChange={(e) => updateEigCell(r, c, e.target.value)}
                        className={`rounded border px-2 py-1.5 text-center font-mono text-xs tabular-nums focus:border-cyan-400 focus:outline-none ${
                          r === c
                            ? 'border-cyan-500/35 bg-[#0A1322] text-cyan-200'
                            : 'border-[#1E2B40] bg-[#080E18] text-slate-200'
                        }`}
                      />
                    ))
                  )}
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEigMat([[4, 1, -2], [1, 2, 0], [-2, 0, 3]])}
                  className="cursor-pointer rounded border border-[#1E2B40] px-2.5 py-1 text-xs text-slate-300 hover:text-cyan-200"
                >
                  Reset 3×3 Demo
                </button>
              </div>
            </Panel>

            <Panel
              title="Jacobi Spectral Decomposition"
              subtitle={eigRes?.method ?? 'Waiting for computation…'}
              className="xl:col-span-7"
            >
              {eigRes && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-[#1A2538] bg-[#080E18] p-3">
                    <div className="text-[11px] text-slate-400">Characteristic Polynomial (Faddeev–LeVerrier)</div>
                    <div className="mt-1 font-mono text-xs text-cyan-300">
                      p(λ) = {formatPoly(eigRes.characteristic_polynomial)} = 0
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-xs text-slate-400">Eigenvalues (λ₁ ≥ λ₂ ≥ …)</div>
                    <div className="flex flex-wrap gap-3 font-mono text-sm text-emerald-300">
                      {eigRes.eigenvalues.map((lam, i) => (
                        <span key={i}>λ{i + 1} = {lam.toFixed(5)}</span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-[#1A2538] pt-4 sm:grid-cols-4">
                    <MetricReadout
                      label="max ‖Av − λv‖"
                      value={eigRes.verification.max_eigen_residual?.toExponential(2) ?? '—'}
                      tone="emerald"
                    />
                    <MetricReadout
                      label="‖A − PDPᵀ‖_F"
                      value={eigRes.verification.reconstruction_error_frob?.toExponential(2) ?? '—'}
                      tone="cyan"
                    />
                    <MetricReadout
                      label="‖PᵀP − I‖_F"
                      value={eigRes.verification.orthogonality_error_frob?.toExponential(2) ?? '—'}
                    />
                    <MetricReadout
                      label="|tr(A) − Σλ|"
                      value={eigRes.verification.trace_check_diff?.toExponential(2) ?? '—'}
                    />
                  </div>
                </div>
              )}
            </Panel>
          </div>

          {eigRes && eigRes.eigenvectors && eigRes.diagonal_matrix && (
            <>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Panel title="Eigenvector Matrix (P)" subtitle="Orthonormal columns">
                  <MatrixView matrix={eigRes.eigenvectors} digits={4} />
                </Panel>
                <Panel title="Diagonal Matrix (D)" subtitle="Eigenvalues on main diagonal">
                  <MatrixView matrix={eigRes.diagonal_matrix} digits={4} highlightDiag />
                </Panel>
                <Panel title="Reconstructed (P · D · Pᵀ)" subtitle="Matches input A">
                  <MatrixView matrix={eigRes.reconstructed_matrix} digits={4} />
                </Panel>
              </div>

              <Panel title="Jacobi Rotation Convergence Log" subtitle="Largest off-diagonal magnitude annihilated at each recorded step">
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eigRes.iterations} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="#1A2538" strokeDasharray="3 3" />
                      <XAxis dataKey="iteration" stroke="#64748B" fontSize={11} />
                      <YAxis stroke="#64748B" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0A111D',
                          border: '1px solid #1E2B40',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="off_diag_max" name="Max |off-diagonal|" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
            </>
          )}
        </div>
      )}
    </div>
  );
}
