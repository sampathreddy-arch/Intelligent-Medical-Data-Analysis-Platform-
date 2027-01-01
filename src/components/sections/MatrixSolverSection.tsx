import { useState } from 'react';
import { Play } from 'lucide-react';
import { mediatrixApi } from '../../lib/api';
import type { LinearSolverResult, MatrixOpResult } from '../../types/mediatrix';
import {
  ErrorNotice,
  MatrixView,
  MetricReadout,
  Panel,
  SectionHeader,
  SegmentedTabs,
  VerificationLabel,
} from '../ui/ScientificPrimitives';

function EditableMatrix({
  label,
  matrix,
  onChange,
}: {
  label: string;
  matrix: number[][];
  onChange: (next: number[][]) => void;
}) {
  const update = (r: number, c: number, raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    const copy = matrix.map((row) => [...row]);
    copy[r][c] = val;
    onChange(copy);
  };

  return (
    <div>
      <div className="mb-2 text-xs font-medium text-slate-300">{label}</div>
      <div className="inline-grid gap-1.5" style={{ gridTemplateColumns: `repeat(${matrix[0]?.length ?? 1}, minmax(56px, 68px))` }}>
        {matrix.map((row, r) =>
          row.map((val, c) => (
            <input
              key={`${r}-${c}`}
              type="number"
              step="0.5"
              value={val}
              onChange={(e) => update(r, c, e.target.value)}
              className="rounded border border-[#1E2B40] bg-[#080E18] px-2 py-1.5 text-center font-mono text-xs tabular-nums text-slate-100 focus:border-cyan-400 focus:outline-none"
              aria-label={`${label} row ${r + 1} col ${c + 1}`}
            />
          ))
        )}
      </div>
    </div>
  );
}

const MATRIX_OPS = [
  { value: 'properties', label: 'Properties' },
  { value: 'add', label: 'A + B' },
  { value: 'subtract', label: 'A − B' },
  { value: 'multiply', label: 'A · B' },
  { value: 'transpose', label: 'Aᵀ' },
  { value: 'determinant', label: 'det(A)' },
  { value: 'inverse', label: 'A⁻¹' },
  { value: 'rank', label: 'Rank / RREF' },
  { value: 'trace', label: 'Trace' },
  { value: 'identity', label: 'Identity' },
];

export function MatrixSolverSection() {
  const [subTab, setSubTab] = useState<'solver' | 'matrix'>('solver');

  // Matrix Lab state
  const [op, setOp] = useState('properties');
  const [matA, setMatA] = useState<number[][]>([
    [4, 2, 1],
    [2, 5, 2],
    [1, 2, 3],
  ]);
  const [matB, setMatB] = useState<number[][]>([
    [1, 0, 2],
    [0, 3, -1],
    [2, 1, 1],
  ]);
  const [matRes, setMatRes] = useState<MatrixOpResult | null>(null);
  const [matErr, setMatErr] = useState<string | null>(null);

  // Linear Equation Solver state
  const [method, setMethod] = useState<'gaussian' | 'gauss_jordan' | 'lu_doolittle'>('gaussian');
  const [sysA, setSysA] = useState<number[][]>([
    [2, 1, -1],
    [-3, -1, 2],
    [-2, 1, 2],
  ]);
  const [sysB, setSysB] = useState<number[]>([8, -11, -3]);
  const [solverRes, setSolverRes] = useState<LinearSolverResult | null>(null);
  const [solverErr, setSolverErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runMatrixOp = async (nextOp = op, a = matA, b = matB) => {
    setMatErr(null);
    setBusy(true);
    try {
      const needsB = nextOp === 'add' || nextOp === 'subtract' || nextOp === 'multiply';
      const res = await mediatrixApi.operateMatrix({
        operation: nextOp,
        matrix_a: a,
        matrix_b: needsB ? b : undefined,
      });
      setMatRes(res);
    } catch (err) {
      setMatErr(err instanceof Error ? err.message : 'Matrix operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const runSolver = async (nextMethod = method, a = sysA, b = sysB) => {
    setSolverErr(null);
    setBusy(true);
    try {
      const res = await mediatrixApi.solveLinear({ a, b, method: nextMethod });
      setSolverRes(res);
    } catch (err) {
      setSolverErr(err instanceof Error ? err.message : 'Linear solver failed.');
    } finally {
      setBusy(false);
    }
  };

  const applySolverPreset = (kind: 'unique' | 'infinite' | 'inconsistent') => {
    if (kind === 'unique') {
      const a = [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]];
      const b = [8, -11, -3];
      setSysA(a);
      setSysB(b);
      runSolver(method, a, b);
    } else if (kind === 'infinite') {
      const a = [[1, 2, 1], [2, 4, 2], [1, 1, 2]];
      const b = [3, 6, 4];
      setSysA(a);
      setSysB(b);
      runSolver(method, a, b);
    } else {
      const a = [[1, 1, 1], [2, 2, 2], [1, -1, 2]];
      const b = [2, 7, 1];
      setSysA(a);
      setSysB(b);
      runSolver(method, a, b);
    }
  };

  const resizeSystem = (nextSize: number) => {
    const a = Array.from({ length: nextSize }, (_, r) =>
      Array.from({ length: nextSize }, (_, c) => (r === c ? 2 : r + c === nextSize - 1 ? 1 : 0))
    );
    const b = Array.from({ length: nextSize }, (_, r) => r + 1);
    setSysA(a);
    setSysB(b);
    setSolverRes(null);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Section 03"
        title="Matrix Laboratory & Linear Equation Solver"
        description="Execute manual matrix operations and solve linear systems Ax = b via Gaussian elimination with back substitution, Gauss-Jordan RREF, or Doolittle LU decomposition with Rouché–Capelli classification."
        actions={
          <SegmentedTabs
            value={subTab}
            onChange={setSubTab}
            options={[
              { value: 'solver', label: 'Linear Equation Solver' },
              { value: 'matrix', label: 'Matrix Laboratory' },
            ]}
          />
        }
      />

      {subTab === 'solver' ? (
        <div className="space-y-6">
          <ErrorNotice message={solverErr} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <Panel
              title="System Definition (Ax = b)"
              subtitle="Choose an algorithm, enter custom coefficients, or load a Rouché–Capelli case"
              className="xl:col-span-6"
            >
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SegmentedTabs
                    value={method}
                    onChange={(next) => {
                      setMethod(next);
                      runSolver(next, sysA, sysB);
                    }}
                    options={[
                      { value: 'gaussian', label: 'Gaussian' },
                      { value: 'gauss_jordan', label: 'Gauss-Jordan' },
                      { value: 'lu_doolittle', label: 'Doolittle LU' },
                    ]}
                  />
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>Size:</span>
                    {[2, 3, 4].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => resizeSystem(sz)}
                        className={`cursor-pointer rounded border px-2 py-1 font-mono text-xs ${
                          sysA.length === sz
                            ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                            : 'border-[#1E2B40] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sz}×{sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => applySolverPreset('unique')} className="cursor-pointer rounded border border-[#1E2B40] bg-[#0A111D] px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200">
                    Unique Solution
                  </button>
                  <button type="button" onClick={() => applySolverPreset('infinite')} className="cursor-pointer rounded border border-[#1E2B40] bg-[#0A111D] px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200">
                    Infinite Solutions
                  </button>
                  <button type="button" onClick={() => applySolverPreset('inconsistent')} className="cursor-pointer rounded border border-[#1E2B40] bg-[#0A111D] px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200">
                    Inconsistent System
                  </button>
                </div>

                <div className="flex flex-wrap items-start gap-6">
                  <EditableMatrix label="Coefficient Matrix A" matrix={sysA} onChange={setSysA} />
                  <div>
                    <div className="mb-2 text-xs font-medium text-slate-300">RHS Vector b</div>
                    <div className="flex flex-col gap-1.5">
                      {sysB.map((val, r) => (
                        <input
                          key={r}
                          type="number"
                          step="0.5"
                          value={val}
                          onChange={(e) => {
                            const num = Number(e.target.value);
                            if (!Number.isFinite(num)) return;
                            const next = [...sysB];
                            next[r] = num;
                            setSysB(next);
                          }}
                          className="w-16 rounded border border-[#1E2B40] bg-[#080E18] px-2 py-1.5 text-center font-mono text-xs text-cyan-200 focus:border-cyan-400 focus:outline-none"
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => runSolver()}
                  disabled={busy}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  Solve System in Python
                </button>
              </div>
            </Panel>

            <Panel
              title="Rouché–Capelli Classification & Solution"
              subtitle="Live numerical output with residual verification"
              className="xl:col-span-6"
            >
              {!solverRes ? (
                <div className="flex h-52 items-center justify-center text-xs text-slate-500">
                  Click "Solve System in Python" or pick a preset to run elimination.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4 border-b border-[#1A2538] pb-4">
                    <MetricReadout label="rank(A)" value={solverRes.rank_a} tone="cyan" />
                    <MetricReadout label="rank([A | b])" value={solverRes.rank_augmented} tone="cyan" />
                    <MetricReadout
                      label="Residual ‖Ax − b‖₂"
                      value={solverRes.verification.residual_norm_l2 !== null ? solverRes.verification.residual_norm_l2.toExponential(2) : 'N/A'}
                      tone={solverRes.verification.verified ? 'emerald' : 'rose'}
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-100">{solverRes.classification_label}</span>
                      <VerificationLabel passed={solverRes.verification.verified} passText="Residual Verified" />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{solverRes.explanation}</p>
                    {solverRes.method_note && (
                      <p className="mt-2 rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                        {solverRes.method_note}
                      </p>
                    )}
                  </div>

                  {solverRes.solution && solverRes.classification === 'unique' && (
                    <div className="rounded-lg border border-[#1A2538] bg-[#080E18] p-3">
                      <div className="mb-1.5 text-[11px] text-slate-400">Solution Vector x</div>
                      <div className="flex flex-wrap gap-4 font-mono text-sm text-emerald-300">
                        {solverRes.solution.map((val, i) => (
                          <span key={i}>x{i + 1} = {val.toFixed(6)}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {solverRes.parametric_expressions && (
                    <div className="rounded-lg border border-[#1A2538] bg-[#080E18] p-3 font-mono text-xs text-amber-200 space-y-1">
                      {solverRes.parametric_expressions.map((expr) => (
                        <div key={expr}>{expr}</div>
                      ))}
                    </div>
                  )}

                  {solverRes.lu && (
                    <div className="flex flex-wrap gap-6 border-t border-[#1A2538] pt-4">
                      <MatrixView matrix={solverRes.lu.L} label="Lower L (diag = 1)" digits={3} />
                      <MatrixView matrix={solverRes.lu.U} label="Upper U" digits={3} />
                    </div>
                  )}
                </div>
              )}
            </Panel>
          </div>

          {solverRes && solverRes.steps.length > 0 && (
            <Panel title="Step-by-Step Row Operations" subtitle={`${solverRes.steps.length} recorded elimination steps`}>
              <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
                {solverRes.steps.map((st, idx) => (
                  <div key={idx} className="flex flex-col gap-2 border-b border-[#172133] pb-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-mono text-xs font-medium text-cyan-300">
                        {idx + 1}. {st.operation}
                      </div>
                      <div className="text-xs text-slate-400">{st.detail}</div>
                    </div>
                    {st.matrix && <MatrixView matrix={st.matrix} digits={2} />}
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <ErrorNotice message={matErr} />

          <Panel
            title="Matrix Laboratory Operations"
            subtitle="All calculations execute manually in Python with singularity & dimension validation"
          >
            <div className="space-y-5">
              <div className="flex flex-wrap gap-1.5">
                {MATRIX_OPS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => {
                      setOp(m.value);
                      runMatrixOp(m.value, matA, matB);
                    }}
                    className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      op === m.value
                        ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                        : 'border-[#1E2B40] bg-[#0A111D] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-start gap-8">
                <EditableMatrix label="Matrix A (3×3)" matrix={matA} onChange={setMatA} />
                {(op === 'add' || op === 'subtract' || op === 'multiply') && (
                  <EditableMatrix label="Matrix B (3×3)" matrix={matB} onChange={setMatB} />
                )}
              </div>

              <button
                type="button"
                onClick={() => runMatrixOp()}
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Compute Operation
              </button>
            </div>
          </Panel>

          {matRes && (
            <Panel
              title={`Result: ${matRes.operation.toUpperCase()}`}
              subtitle={matRes.definition}
              right={<code className="font-mono text-xs text-cyan-300">{matRes.formula}</code>}
            >
              <div className="space-y-4">
                {matRes.result_matrix && (
                  <MatrixView matrix={matRes.result_matrix} label="Computed Matrix Output" digits={4} />
                )}
                {matRes.result_scalar !== null && (
                  <MetricReadout label="Scalar Output" value={matRes.result_scalar.toFixed(6)} tone="cyan" />
                )}

                <div className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-[#1A2538] pt-4 text-xs sm:grid-cols-3 lg:grid-cols-4">
                  {Object.entries(matRes.verification).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-slate-500">{k.replace(/_/g, ' ')}: </span>
                      <span className="font-mono text-slate-200">
                        {typeof v === 'boolean' ? (v ? 'Yes' : 'No') : Array.isArray(v) ? `[${v.join(', ')}]` : String(v ?? '—')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
