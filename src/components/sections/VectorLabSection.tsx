import { useEffect, useState } from 'react';
import { mediatrixApi } from '../../lib/api';
import type { VectorResult } from '../../types/mediatrix';
import {
  ErrorNotice,
  FormulaLine,
  MetricReadout,
  Panel,
  SectionHeader,
  SegmentedTabs,
  VerificationLabel,
} from '../ui/ScientificPrimitives';
import { VectorCanvas2D } from '../visuals/VectorCanvas2D';
import { VectorScene3D } from '../visuals/VectorScene3D';

function fmtVec(v: number[] | null | undefined): string {
  if (!v) return '—';
  return `[${v.map((x) => x.toFixed(3)).join(', ')}]`;
}

export function VectorLabSection() {
  const [dim, setDim] = useState<'2' | '3'>('3');
  const [u, setU] = useState<number[]>([3, 1, 2]);
  const [v, setV] = useState<number[]>([1, 3, -1]);
  const [scalar, setScalar] = useState<number>(2);
  const [showParallelogram, setShowParallelogram] = useState(true);
  const [showProjection, setShowProjection] = useState(true);
  const [showCross, setShowCross] = useState(true);
  const [showSum, setShowSum] = useState(true);
  const [showDiff, setShowDiff] = useState(false);

  const [result, setResult] = useState<VectorResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const activeDim = Number(dim);
    const uSlice = u.slice(0, activeDim);
    const vSlice = v.slice(0, activeDim);
    let cancelled = false;
    mediatrixApi
      .computeVectors({ u: uSlice, v: vSlice, scalar })
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Vector computation error.');
      });
    return () => {
      cancelled = true;
    };
  }, [dim, u, v, scalar]);

  const updateComponent = (vec: 'u' | 'v', idx: number, raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    if (vec === 'u') {
      const next = [...u];
      next[idx] = num;
      setU(next);
    } else {
      const next = [...v];
      next[idx] = num;
      setV(next);
    }
  };

  const applyPreset = (preset: 'default' | 'orthogonal' | 'dependent') => {
    if (preset === 'default') {
      setU([3, 1, 2]);
      setV([1, 3, -1]);
    } else if (preset === 'orthogonal') {
      setU(dim === '2' ? [3, 0, 0] : [2, 1, 0]);
      setV(dim === '2' ? [0, 2.5, 0] : [-1, 2, 1]);
    } else {
      setU([2, 1, -1]);
      setV([4, 2, -2]);
    }
  };

  const labels = ['x', 'y', 'z'];

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Section 02"
        title="Vector Laboratory"
        description="Explore vector algebra geometrically in ℝ² and ℝ³. Modify vector components live to update Python computations for dot products, 3D cross products, norms, projections, orthogonality, and rank-based linear independence."
        actions={
          <SegmentedTabs
            value={dim}
            onChange={(next) => setDim(next)}
            options={[
              { value: '2', label: '2D Geometry (ℝ²)' },
              { value: '3', label: '3D Geometry (ℝ³)' },
            ]}
          />
        }
      />

      <ErrorNotice message={error} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Controls Column */}
        <Panel
          title="Vector Inputs"
          subtitle="Adjust components live or load a preset configuration"
          className="xl:col-span-5"
        >
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset('default')}
                className="cursor-pointer rounded-md border border-[#1E2B40] bg-[#0A111D] px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                General Pair
              </button>
              <button
                type="button"
                onClick={() => applyPreset('orthogonal')}
                className="cursor-pointer rounded-md border border-[#1E2B40] bg-[#0A111D] px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                Orthogonal (u ⊥ v)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('dependent')}
                className="cursor-pointer rounded-md border border-[#1E2B40] bg-[#0A111D] px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                Linearly Dependent
              </button>
            </div>

            {/* Vector u */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-cyan-300">Vector u</span>
                <span className="font-mono text-slate-400">{fmtVec(u.slice(0, Number(dim)))}</span>
              </div>
              <div className="space-y-2.5">
                {Array.from({ length: Number(dim) }).map((_, i) => (
                  <div key={`u-${i}`} className="flex items-center gap-3">
                    <span className="w-6 font-mono text-xs text-slate-400">u{labels[i]}</span>
                    <input
                      type="range"
                      min={-6}
                      max={6}
                      step={0.5}
                      value={u[i]}
                      onChange={(e) => updateComponent('u', i, e.target.value)}
                      className="med-slider flex-1"
                    />
                    <input
                      type="number"
                      step={0.5}
                      value={u[i]}
                      onChange={(e) => updateComponent('u', i, e.target.value)}
                      className="w-16 rounded border border-[#1E2B40] bg-[#080E18] px-2 py-1 text-right font-mono text-xs text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Vector v */}
            <div className="border-t border-[#1A2538] pt-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-blue-400">Vector v</span>
                <span className="font-mono text-slate-400">{fmtVec(v.slice(0, Number(dim)))}</span>
              </div>
              <div className="space-y-2.5">
                {Array.from({ length: Number(dim) }).map((_, i) => (
                  <div key={`v-${i}`} className="flex items-center gap-3">
                    <span className="w-6 font-mono text-xs text-slate-400">v{labels[i]}</span>
                    <input
                      type="range"
                      min={-6}
                      max={6}
                      step={0.5}
                      value={v[i]}
                      onChange={(e) => updateComponent('v', i, e.target.value)}
                      className="med-slider flex-1"
                    />
                    <input
                      type="number"
                      step={0.5}
                      value={v[i]}
                      onChange={(e) => updateComponent('v', i, e.target.value)}
                      className="w-16 rounded border border-[#1E2B40] bg-[#080E18] px-2 py-1 text-right font-mono text-xs text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Scalar k */}
            <div className="border-t border-[#1A2538] pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Scalar multiplier k</span>
                <span className="font-mono text-cyan-300">{scalar.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={4}
                step={0.5}
                value={scalar}
                onChange={(e) => setScalar(Number(e.target.value))}
                className="med-slider mt-2 w-full"
              />
            </div>

            {/* Overlay Toggles */}
            <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-[#1A2538] pt-4 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input type="checkbox" checked={showParallelogram} onChange={(e) => setShowParallelogram(e.target.checked)} className="accent-cyan-400" />
                Parallelogram
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input type="checkbox" checked={showProjection} onChange={(e) => setShowProjection(e.target.checked)} className="accent-cyan-400" />
                Projection
              </label>
              {dim === '3' ? (
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={showCross} onChange={(e) => setShowCross(e.target.checked)} className="accent-cyan-400" />
                  Cross Product (u×v)
                </label>
              ) : (
                <>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={showSum} onChange={(e) => setShowSum(e.target.checked)} className="accent-cyan-400" />
                    u + v
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={showDiff} onChange={(e) => setShowDiff(e.target.checked)} className="accent-cyan-400" />
                    u − v
                  </label>
                </>
              )}
            </div>
          </div>
        </Panel>

        {/* Visualization Viewport */}
        <Panel
          title={dim === '2' ? 'Interactive 2D Coordinate Plane' : 'Interactive 3D Vector Space (Drag to Orbit)'}
          subtitle={dim === '2' ? 'Unit-scaled axes with angle arc and orthogonal projection drop' : 'WebGL Three.js scene with cross-product normal vector'}
          className="xl:col-span-7"
        >
          {result ? (
            dim === '2' ? (
              <VectorCanvas2D
                data={result}
                showParallelogram={showParallelogram}
                showProjection={showProjection}
                showSum={showSum}
                showDiff={showDiff}
              />
            ) : (
              <VectorScene3D
                data={result}
                showCross={showCross}
                showParallelogram={showParallelogram}
                showProjection={showProjection}
              />
            )
          ) : (
            <div className="flex h-[380px] items-center justify-center rounded-lg border border-[#1E2B40] bg-[#080E18] text-xs text-slate-500">
              Computing vector geometry…
            </div>
          )}
        </Panel>
      </div>

      {/* Computation Readouts */}
      {result && (
        <>
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-[#1E2B40] bg-[#0D1420] p-5 sm:grid-cols-3 lg:grid-cols-5">
            <MetricReadout label="Dot Product (u · v)" value={result.dot_product.toFixed(4)} tone="cyan" />
            <MetricReadout
              label="Angle θ"
              value={result.angle_deg !== null ? `${result.angle_deg.toFixed(2)}°` : '—'}
              subtext={result.angle_rad !== null ? `${result.angle_rad.toFixed(4)} rad` : undefined}
            />
            <MetricReadout label="Magnitudes" value={`${result.magnitude_u.toFixed(2)} / ${result.magnitude_v.toFixed(2)}`} subtext="‖u‖₂ / ‖v‖₂" />
            <MetricReadout
              label={dim === '3' ? '‖u × v‖ (Area)' : 'Parallelogram Area'}
              value={result.cross_magnitude !== null ? result.cross_magnitude.toFixed(4) : '—'}
              tone="amber"
            />
            <MetricReadout
              label="Independence"
              value={result.linear_independence.is_independent ? 'Independent' : 'Dependent'}
              tone={result.linear_independence.is_independent ? 'emerald' : 'amber'}
              subtext={`rank = ${result.linear_independence.rank} / ${result.linear_independence.vector_count}`}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel title="Computed Vector Outputs" subtitle="Exact results returned by backend/math_engine/vectors.py">
              <div className="space-y-1">
                <FormulaLine label="u + v" formula={fmtVec(result.addition)} />
                <FormulaLine label="u − v" formula={fmtVec(result.subtraction)} />
                <FormulaLine label={`${scalar.toFixed(1)} · u`} formula={fmtVec(result.scaled_u)} />
                <FormulaLine label="Unit û" formula={fmtVec(result.unit_u)} />
                <FormulaLine label="Unit v̂" formula={fmtVec(result.unit_v)} />
                <FormulaLine label="projᵥ(u)" formula={fmtVec(result.projection.vector)} />
                <FormulaLine label="u − projᵥ(u)" formula={fmtVec(result.projection.orthogonal_component)} />
                {dim === '3' && (
                  <FormulaLine label="Cross u × v" formula={fmtVec(result.cross_product)} />
                )}
              </div>
            </Panel>

            <Panel title="Step-by-Step Derivation & Verification" subtitle="Automated mathematical identity checks">
              <div className="space-y-2.5">
                {result.steps.map((s) => (
                  <div key={s.title} className="border-b border-[#1A2538] pb-2 text-xs last:border-b-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium text-slate-200">{s.title}</span>
                      <code className="font-mono text-[11px] text-cyan-300">{s.formula}</code>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">{s.detail}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-4 border-t border-[#1A2538] pt-3">
                <VerificationLabel passed={result.verification.cauchy_schwarz_holds} passText="Cauchy–Schwarz Holds" />
                <VerificationLabel passed={result.verification.triangle_inequality_holds} passText="Triangle Inequality Holds" />
                <VerificationLabel passed={result.is_orthogonal} passText="Orthogonal (u·v = 0)" failText="Not Orthogonal" />
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
