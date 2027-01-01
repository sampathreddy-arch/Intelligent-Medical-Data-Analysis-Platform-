import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { mediatrixApi } from '../../lib/api';
import type {
  DatasetAnalysis,
  RegressionResult,
  RootsResult,
  VerificationSuiteResult,
} from '../../types/mediatrix';
import {
  ErrorNotice,
  MatrixView,
  MetricReadout,
  Panel,
  SectionHeader,
  SegmentedTabs,
  VerificationLabel,
} from '../ui/ScientificPrimitives';

function ComplexPlane({ roots }: { roots: RootsResult['roots'] }) {
  const maxAbs = Math.max(2, ...roots.flatMap((r) => [Math.abs(r.real), Math.abs(r.imag)]));
  const bound = Math.ceil(maxAbs * 1.25);
  const size = 240;
  const pad = 20;
  const scale = (size - 2 * pad) / (2 * bound);
  const toX = (x: number) => size / 2 + x * scale;
  const toY = (y: number) => size / 2 - y * scale;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto block w-full max-w-[240px] rounded-lg border border-[#1E2B40] bg-[#080E18]">
      <line x1={pad} y1={size / 2} x2={size - pad} y2={size / 2} stroke="#334866" strokeWidth="1" />
      <line x1={size / 2} y1={pad} x2={size / 2} y2={size - pad} stroke="#334866" strokeWidth="1" />
      <text x={size - pad + 2} y={size / 2 + 3} fill="#64748B" fontSize="9" fontFamily="IBM Plex Mono, monospace">Re</text>
      <text x={size / 2 + 4} y={pad + 2} fill="#64748B" fontSize="9" fontFamily="IBM Plex Mono, monospace">Im</text>
      {roots.map((r) => (
        <g key={r.index}>
          <circle
            cx={toX(r.real)}
            cy={toY(r.imag)}
            r="5"
            fill={r.is_real ? '#22D3EE' : '#F59E0B'}
            stroke="#070B12"
            strokeWidth="1.5"
          />
          <text
            x={toX(r.real) + 7}
            y={toY(r.imag) - 5}
            fill="#CBD5E1"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            r{r.index}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function ModellingVerificationSection({ analysis }: { analysis: DatasetAnalysis | null }) {
  const [subTab, setSubTab] = useState<'modelling' | 'verify'>('modelling');

  // Regression state
  const [degree, setDegree] = useState(2);
  const [featXIdx, setFeatXIdx] = useState(0); // Age
  const [featYIdx, setFeatYIdx] = useState(1); // Systolic BP
  const [evalX, setEvalX] = useState(50);
  const [regRes, setRegRes] = useState<RegressionResult | null>(null);
  const [regErr, setRegErr] = useState<string | null>(null);

  // Aberth-Ehrlich standalone root finder state
  const [polyText, setPolyText] = useState('1, -1, -1, -1, -2');
  const [rootsRes, setRootsRes] = useState<RootsResult | null>(null);
  const [rootsErr, setRootsErr] = useState<string | null>(null);

  // Verification suite state
  const [verifyRes, setVerifyRes] = useState<VerificationSuiteResult | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [verifyFilter, setVerifyFilter] = useState<'all' | 'passed' | 'failed'>('all');

  useEffect(() => {
    if (!analysis || analysis.raw_matrix.length === 0) return;
    const xIdx = Math.min(featXIdx, analysis.features.length - 1);
    const yIdx = Math.min(featYIdx, analysis.features.length - 1);
    if (xIdx === yIdx) return;

    const xs = analysis.raw_matrix.map((row) => row[xIdx]);
    const ys = analysis.raw_matrix.map((row) => row[yIdx]);
    let cancelled = false;
    mediatrixApi
      .computeRegression({ x: xs, y: ys, degree, eval_x: evalX })
      .then((res) => {
        if (!cancelled) {
          setRegRes(res);
          setRegErr(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setRegErr(err instanceof Error ? err.message : 'Regression failed.');
      });
    return () => {
      cancelled = true;
    };
  }, [analysis, featXIdx, featYIdx, degree, evalX]);

  const runRoots = async () => {
    setRootsErr(null);
    const parsed = polyText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    if (parsed.length < 2) {
      setRootsErr('Enter at least 2 comma-separated coefficients (highest degree first).');
      return;
    }
    try {
      const res = await mediatrixApi.computeRoots({ coefficients_desc: parsed, eval_x: 2 });
      setRootsRes(res);
    } catch (err) {
      setRootsErr(err instanceof Error ? err.message : 'Root finder failed.');
    }
  };

  useEffect(() => {
    runRoots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runVerification = async () => {
    setVerifyErr(null);
    setVerifyBusy(true);
    try {
      const res = await mediatrixApi.runVerificationSuite();
      setVerifyRes(res);
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : 'Verification suite failed to execute.');
    } finally {
      setVerifyBusy(false);
    }
  };

  // Merge scatter points and fitted curve for Recharts ComposedChart
  const chartData = regRes
    ? [
        ...regRes.points.map((p) => ({ x: p.x, actual: p.y, fitted: null as number | null })),
        ...regRes.curve.map((c) => ({ x: c.x, actual: null as number | null, fitted: c.y_fit })),
      ].sort((a, b) => a.x - b.x)
    : [];

  const filteredChecks = verifyRes?.checks.filter((c) =>
    verifyFilter === 'all' ? true : c.status === verifyFilter
  ) ?? [];

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Section 06"
        title="Mathematical Modelling & Verification"
        description="Fit least-squares polynomial models using Vandermonde normal equations, evaluate via Horner's method, locate real and complex roots with Aberth–Ehrlich iteration, and execute the real automated Python verification test suite."
        actions={
          <SegmentedTabs
            value={subTab}
            onChange={setSubTab}
            options={[
              { value: 'modelling', label: 'Polynomial Modelling' },
              { value: 'verify', label: 'Verification Centre' },
            ]}
          />
        }
      />

      {subTab === 'modelling' ? (
        <div className="space-y-6">
          <ErrorNotice message={regErr} />

          <Panel
            title="Least-Squares Polynomial Regression (Normal Equations)"
            subtitle="Fits y ≈ c₀ + c₁x + … + c_d xᵈ by solving (VᵀV)c = Vᵀy manually in Python on the active medical cohort"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs text-slate-400">Predictor Feature (x)</label>
                <select
                  value={featXIdx}
                  onChange={(e) => setFeatXIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#1E2B40] bg-[#080E18] px-3 py-2 text-xs text-slate-100"
                >
                  {(analysis?.features ?? []).map((f, idx) => (
                    <option key={f} value={idx}>{f.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-slate-400">Target Feature (y)</label>
                <select
                  value={featYIdx}
                  onChange={(e) => setFeatYIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#1E2B40] bg-[#080E18] px-3 py-2 text-xs text-slate-100"
                >
                  {(analysis?.features ?? []).map((f, idx) => (
                    <option key={f} value={idx}>{f.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-xs text-slate-400">
                  <span>Polynomial Degree</span>
                  <span className="font-mono text-cyan-300">{degree}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={degree}
                  onChange={(e) => setDegree(Number(e.target.value))}
                  className="med-slider mt-2 w-full"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-slate-400">Horner Eval Point (x)</label>
                <input
                  type="number"
                  value={evalX}
                  onChange={(e) => setEvalX(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#1E2B40] bg-[#080E18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            {regRes && (
              <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="h-[300px] lg:col-span-8">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: -6, bottom: 4 }}>
                      <CartesianGrid stroke="#1A2538" strokeDasharray="3 3" />
                      <XAxis dataKey="x" type="number" domain={['auto', 'auto']} stroke="#64748B" fontSize={11} />
                      <YAxis stroke="#64748B" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0A111D',
                          border: '1px solid #1E2B40',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Scatter dataKey="actual" name="Observed Patient" fill="#3B82F6" />
                      <Line dataKey="fitted" name="Polynomial Fit" stroke="#22D3EE" strokeWidth={2.2} dot={false} connectNulls />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-4 lg:col-span-4">
                  <div className="rounded-lg border border-[#1A2538] bg-[#080E18] p-3">
                    <div className="text-[11px] text-slate-400">Fitted Model</div>
                    <div className="mt-1 break-words font-mono text-xs text-cyan-300">{regRes.equation}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <MetricReadout label="R²" value={regRes.metrics.r_squared.toFixed(4)} tone="cyan" />
                    <MetricReadout label="Adjusted R²" value={regRes.metrics.adjusted_r_squared.toFixed(4)} />
                    <MetricReadout label="RMSE" value={regRes.metrics.rmse.toFixed(4)} tone="amber" />
                    <MetricReadout label="Normal Eq Err" value={regRes.metrics.normal_eq_residual.toExponential(1)} tone="emerald" />
                  </div>
                  <div className="border-t border-[#1A2538] pt-3 text-xs">
                    <div className="text-slate-400">Horner evaluation at x = {regRes.horner.x}</div>
                    <div className="mt-1 font-mono text-emerald-300">
                      p({regRes.horner.x}) = {regRes.horner.p_x.toFixed(4)} · p&apos;({regRes.horner.x}) = {regRes.horner.dp_x.toFixed(4)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Panel>

          {regRes && (
            <Panel title="Normal Equations System (VᵀV)c = Vᵀy" subtitle="Constructed manually from Vandermonde basis matrix">
              <div className="flex flex-wrap items-start gap-8">
                <MatrixView matrix={regRes.normal_matrix_preview} label="Gram Matrix VᵀV" digits={2} />
                <div>
                  <div className="mb-1.5 text-xs text-slate-400">RHS Vector Vᵀy</div>
                  <div className="rounded-lg border border-[#1A2538] bg-[#080E18] p-3 font-mono text-xs text-cyan-200 space-y-1">
                    {regRes.normal_rhs.map((val, i) => (
                      <div key={i}>row {i}: {val.toExponential(3)}</div>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          )}

          {/* Standalone Aberth-Ehrlich Root Finder */}
          <Panel
            title="Aberth–Ehrlich Polynomial Root Finder"
            subtitle="Simultaneously locates all real and complex conjugate roots with Horner residual verification"
          >
            <ErrorNotice message={rootsErr} />
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[260px]">
                <label className="mb-1.5 block text-xs text-slate-400">
                  Coefficients (highest power first, comma-separated — default: x⁴ − x³ − x² − x − 2)
                </label>
                <input
                  type="text"
                  value={polyText}
                  onChange={(e) => setPolyText(e.target.value)}
                  className="w-full rounded-lg border border-[#1E2B40] bg-[#080E18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <button
                type="button"
                onClick={runRoots}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                Find Roots
              </button>
            </div>

            {rootsRes && (
              <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <ComplexPlane roots={rootsRes.roots} />
                  <div className="mt-2 flex justify-center gap-4 text-[11px] font-mono text-slate-400">
                    <span className="text-cyan-300">● Real</span>
                    <span className="text-amber-300">● Complex</span>
                  </div>
                </div>
                <div className="lg:col-span-8">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <VerificationLabel
                      passed={rootsRes.converged && rootsRes.max_residual < 1e-8}
                      passText={`Converged in ${rootsRes.iterations} iterations`}
                    />
                    <span className="font-mono text-slate-400">
                      max |p(r)| = {rootsRes.max_residual.toExponential(2)}
                    </span>
                  </div>
                  <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-[#1E2B40] font-sans text-slate-400">
                        <th className="py-2 pr-3 font-medium">Root</th>
                        <th className="py-2 pr-3 font-medium">Type</th>
                        <th className="py-2 pr-3 font-medium">Value</th>
                        <th className="py-2 font-medium text-right">Residual |p(r)|</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#151F30]">
                      {rootsRes.roots.map((r) => (
                        <tr key={r.index} className="text-slate-200">
                          <td className="py-2 pr-3 text-slate-400">r{r.index}</td>
                          <td className={`py-2 pr-3 font-sans ${r.is_real ? 'text-cyan-300' : 'text-amber-300'}`}>
                            {r.is_real ? 'Real' : 'Complex'}
                          </td>
                          <td className="py-2 pr-3">{r.label}</td>
                          <td className="py-2 text-right text-emerald-300">{r.residual.toExponential(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Panel>
        </div>
      ) : (
        <div className="space-y-6">
          <ErrorNotice message={verifyErr} />

          <Panel
            title="Live Python Verification Suite"
            subtitle="Executes backend/tests/test_math_engine.py live on demand — zero fabricated or cached pass counts"
            right={
              <button
                type="button"
                onClick={runVerification}
                disabled={verifyBusy}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                {verifyBusy ? 'Running Python Tests…' : 'Run Verification Suite'}
              </button>
            }
          >
            {!verifyRes ? (
              <div className="rounded-lg border border-[#1E2B40] bg-[#080E18] px-5 py-10 text-center">
                <div className="text-sm font-medium text-slate-200">No test run executed yet in this session</div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Click &ldquo;Run Verification Suite&rdquo; above to execute all 14 real numerical accuracy, residual, singularity, and input-validation tests in Python.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 border-b border-[#1A2538] pb-4 sm:grid-cols-4">
                  <MetricReadout label="Total Checks" value={verifyRes.total} />
                  <MetricReadout label="Passed" value={verifyRes.passed} tone="emerald" />
                  <MetricReadout label="Failed" value={verifyRes.failed} tone={verifyRes.failed > 0 ? 'rose' : 'default'} />
                  <MetricReadout label="Total Runtime" value={`${verifyRes.total_duration_ms.toFixed(1)} ms`} tone="cyan" />
                </div>

                <div className="flex items-center justify-between">
                  <VerificationLabel
                    passed={verifyRes.all_passed}
                    passText="All verification checks passed"
                    failText={`${verifyRes.failed} check(s) failed`}
                  />
                  <SegmentedTabs
                    value={verifyFilter}
                    onChange={setVerifyFilter}
                    options={[
                      { value: 'all', label: `All (${verifyRes.total})` },
                      { value: 'passed', label: `Passed (${verifyRes.passed})` },
                      { value: 'failed', label: `Failed (${verifyRes.failed})` },
                    ]}
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1E2B40] text-slate-400">
                        <th className="py-2 pr-3 font-medium">ID</th>
                        <th className="py-2 pr-3 font-medium">Category</th>
                        <th className="py-2 pr-3 font-medium">Check</th>
                        <th className="py-2 pr-3 font-medium">Status</th>
                        <th className="py-2 pr-3 font-medium text-right">Error</th>
                        <th className="py-2 pr-3 font-medium text-right">Tolerance</th>
                        <th className="py-2 font-medium text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#151F30]">
                      {filteredChecks.map((c) => (
                        <tr key={c.id} className="hover:bg-[#111A29]">
                          <td className="py-2.5 pr-3 font-mono text-cyan-300">{c.id}</td>
                          <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">{c.category}</td>
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-slate-100">{c.name}</div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-400">{c.detail}</div>
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            {c.status === 'passed' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Pass
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-rose-400">
                                <XCircle className="h-3.5 w-3.5" /> Fail
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-200">
                            {c.measured_error !== null ? c.measured_error.toExponential(2) : '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-400">
                            {c.tolerance.toExponential(0)}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums text-slate-400">
                            {c.duration_ms.toFixed(2)} ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
