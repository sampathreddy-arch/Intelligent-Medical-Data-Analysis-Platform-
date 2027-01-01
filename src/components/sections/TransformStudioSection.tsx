import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { mediatrixApi } from '../../lib/api';
import type { TransformResult } from '../../types/mediatrix';
import {
  ErrorNotice,
  MatrixView,
  MetricReadout,
  Panel,
  SectionHeader,
  SegmentedTabs,
  VerificationLabel,
} from '../ui/ScientificPrimitives';
import { TransformCanvas2D } from '../visuals/TransformCanvas2D';
import { TransformScene3D } from '../visuals/TransformScene3D';

export function TransformStudioSection() {
  const [dim, setDim] = useState<'2' | '3'>('2');
  const [rotEnabled, setRotEnabled] = useState(true);
  const [rotAngle, setRotAngle] = useState(30);
  const [rotAxis, setRotAxis] = useState<'x' | 'y' | 'z'>('z');

  const [scaleEnabled, setScaleEnabled] = useState(true);
  const [sx, setSx] = useState(1.4);
  const [sy, setSy] = useState(0.9);
  const [sz, setSz] = useState(1.2);

  const [shearEnabled, setShearEnabled] = useState(false);
  const [kx, setKx] = useState(0.4);
  const [ky, setKy] = useState(0.0);

  const [refEnabled, setRefEnabled] = useState(false);
  const [refAxis2d, setRefAxis2d] = useState<'x' | 'y' | 'y=x'>('x');
  const [refPlane3d, setRefPlane3d] = useState<'xy' | 'yz' | 'xz'>('xy');

  const [result, setResult] = useState<TransformResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ops: Array<Record<string, unknown>> = [];
    if (scaleEnabled) ops.push({ type: 'scaling', label: 'Scaling', sx, sy, sz });
    if (shearEnabled) ops.push({ type: 'shearing', label: 'Shearing', kx, ky, kz: 0 });
    if (rotEnabled) ops.push({ type: 'rotation', label: `Rotation (${rotAngle}°)`, angle_deg: rotAngle, axis: rotAxis });
    if (refEnabled) ops.push({ type: 'reflection', label: 'Reflection', axis: dim === '2' ? refAxis2d : refPlane3d });

    let cancelled = false;
    mediatrixApi
      .computeTransform({ dimension: Number(dim) as 2 | 3, operations: ops })
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Transformation computation error.');
      });
    return () => {
      cancelled = true;
    };
  }, [dim, rotEnabled, rotAngle, rotAxis, scaleEnabled, sx, sy, sz, shearEnabled, kx, ky, refEnabled, refAxis2d, refPlane3d]);

  const resetAll = () => {
    setRotEnabled(true);
    setRotAngle(0);
    setScaleEnabled(true);
    setSx(1);
    setSy(1);
    setSz(1);
    setShearEnabled(false);
    setKx(0);
    setKy(0);
    setRefEnabled(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Section 04"
        title="Transformation Studio"
        description="Compose linear transformations in ℝ² and ℝ³ by multiplying elementary rotation, scaling, shearing, and reflection matrices. Observe live determinant scaling of area/volume, orientation reversal, and orthogonality."
        actions={
          <>
            <SegmentedTabs
              value={dim}
              onChange={setDim}
              options={[
                { value: '2', label: '2D Plane (ℝ²)' },
                { value: '3', label: '3D Space (ℝ³)' },
              ]}
            />
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E2B40] bg-[#0D1420] px-3 py-2 text-xs text-slate-300 hover:text-white whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Identity
            </button>
          </>
        }
      />

      <ErrorNotice message={error} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Parameter Stack */}
        <Panel
          title="Composite Transformation Stack"
          subtitle="Applied in order: M = Mₖ · … · M₂ · M₁"
          className="xl:col-span-5"
        >
          <div className="space-y-4">
            {/* Scaling */}
            <div className="border-b border-[#1A2538] pb-4">
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-200">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={scaleEnabled} onChange={(e) => setScaleEnabled(e.target.checked)} className="accent-cyan-400" />
                  1. Scaling (sx, sy{dim === '3' ? ', sz' : ''})
                </span>
                <span className="font-mono text-slate-400">det = {(sx * sy * (dim === '3' ? sz : 1)).toFixed(2)}</span>
              </label>
              {scaleEnabled && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="w-6 font-mono text-slate-400">sx</span>
                    <input type="range" min={-2} max={2.5} step={0.1} value={sx} onChange={(e) => setSx(Number(e.target.value))} className="med-slider flex-1" />
                    <span className="w-10 text-right font-mono text-cyan-300">{sx.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="w-6 font-mono text-slate-400">sy</span>
                    <input type="range" min={-2} max={2.5} step={0.1} value={sy} onChange={(e) => setSy(Number(e.target.value))} className="med-slider flex-1" />
                    <span className="w-10 text-right font-mono text-cyan-300">{sy.toFixed(1)}</span>
                  </div>
                  {dim === '3' && (
                    <div className="flex items-center gap-3 text-xs">
                      <span className="w-6 font-mono text-slate-400">sz</span>
                      <input type="range" min={-2} max={2.5} step={0.1} value={sz} onChange={(e) => setSz(Number(e.target.value))} className="med-slider flex-1" />
                      <span className="w-10 text-right font-mono text-cyan-300">{sz.toFixed(1)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Shearing */}
            <div className="border-b border-[#1A2538] pb-4">
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-200">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={shearEnabled} onChange={(e) => setShearEnabled(e.target.checked)} className="accent-cyan-400" />
                  2. Shearing (kx, ky)
                </span>
                <span className="font-mono text-slate-400">det = {(1 - kx * ky).toFixed(2)}</span>
              </label>
              {shearEnabled && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="w-6 font-mono text-slate-400">kx</span>
                    <input type="range" min={-1.5} max={1.5} step={0.1} value={kx} onChange={(e) => setKx(Number(e.target.value))} className="med-slider flex-1" />
                    <span className="w-10 text-right font-mono text-cyan-300">{kx.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="w-6 font-mono text-slate-400">ky</span>
                    <input type="range" min={-1.5} max={1.5} step={0.1} value={ky} onChange={(e) => setKy(Number(e.target.value))} className="med-slider flex-1" />
                    <span className="w-10 text-right font-mono text-cyan-300">{ky.toFixed(1)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Rotation */}
            <div className="border-b border-[#1A2538] pb-4">
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-200">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={rotEnabled} onChange={(e) => setRotEnabled(e.target.checked)} className="accent-cyan-400" />
                  3. Rotation (θ)
                </span>
                <span className="font-mono text-slate-400">det = +1.00</span>
              </label>
              {rotEnabled && (
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="w-6 font-mono text-slate-400">θ</span>
                    <input type="range" min={-180} max={180} step={5} value={rotAngle} onChange={(e) => setRotAngle(Number(e.target.value))} className="med-slider flex-1" />
                    <span className="w-12 text-right font-mono text-cyan-300">{rotAngle}°</span>
                  </div>
                  {dim === '3' && (
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>Axis:</span>
                      {(['x', 'y', 'z'] as const).map((ax) => (
                        <button
                          key={ax}
                          type="button"
                          onClick={() => setRotAxis(ax)}
                          className={`cursor-pointer rounded border px-2.5 py-1 font-mono uppercase ${
                            rotAxis === ax ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300' : 'border-[#1E2B40] text-slate-400'
                          }`}
                        >
                          {ax}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Reflection */}
            <div>
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-200">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={refEnabled} onChange={(e) => setRefEnabled(e.target.checked)} className="accent-cyan-400" />
                  4. Reflection
                </span>
                <span className="font-mono text-amber-300">det = −1.00</span>
              </label>
              {refEnabled && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {dim === '2'
                    ? (['x', 'y', 'y=x'] as const).map((ax) => (
                        <button
                          key={ax}
                          type="button"
                          onClick={() => setRefAxis2d(ax)}
                          className={`cursor-pointer rounded border px-2.5 py-1 font-mono ${
                            refAxis2d === ax ? 'border-amber-500/50 bg-amber-500/15 text-amber-300' : 'border-[#1E2B40] text-slate-400'
                          }`}
                        >
                          {ax === 'y=x' ? 'Line y = x' : `${ax}-axis`}
                        </button>
                      ))
                    : (['xy', 'yz', 'xz'] as const).map((pl) => (
                        <button
                          key={pl}
                          type="button"
                          onClick={() => setRefPlane3d(pl)}
                          className={`cursor-pointer rounded border px-2.5 py-1 font-mono uppercase ${
                            refPlane3d === pl ? 'border-amber-500/50 bg-amber-500/15 text-amber-300' : 'border-[#1E2B40] text-slate-400'
                          }`}
                        >
                          {pl}-plane
                        </button>
                      ))}
                </div>
              )}
            </div>
          </div>
        </Panel>

        {/* Interactive Geometry Viewport */}
        <Panel
          title={dim === '2' ? '2D Coordinate Plane (Unit Square & Circle)' : '3D Coordinate Space (Unit Cube, Drag to Orbit)'}
          subtitle="Determinant sign controls handedness / orientation reversal"
          className="xl:col-span-7"
        >
          {result ? (
            dim === '2' ? <TransformCanvas2D data={result} /> : <TransformScene3D data={result} />
          ) : (
            <div className="flex h-[400px] items-center justify-center rounded-lg border border-[#1E2B40] bg-[#080E18] text-xs text-slate-500">
              Computing transformation geometry…
            </div>
          )}
        </Panel>
      </div>

      {/* Determinant & Composite Matrix Readouts */}
      {result && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Panel title="Composite Matrix (M)" subtitle="Exact result of matrix multiplication chain" className="lg:col-span-5">
            <div className="space-y-4">
              <MatrixView matrix={result.composite_matrix} digits={4} />
              <div className="grid grid-cols-2 gap-4 border-t border-[#1A2538] pt-4">
                <MetricReadout
                  label="Determinant det(M)"
                  value={result.determinant.toFixed(4)}
                  tone={result.orientation_reversed ? 'amber' : 'cyan'}
                />
                <MetricReadout
                  label={result.measure_label}
                  value={`${result.scale_factor.toFixed(4)}×`}
                  subtext="|det(M)|"
                />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <VerificationLabel
                  passed={result.is_orthogonal}
                  passText="Orthogonal (MᵀM = I)"
                  failText="Not Orthogonal"
                />
                <VerificationLabel
                  passed={!result.orientation_reversed}
                  passText="Orientation Preserved"
                  failText="Orientation Reversed (det < 0)"
                />
              </div>
            </div>
          </Panel>

          <Panel title="Matrix Multiplication Chain" subtitle="Individual elementary matrices multiplied right-to-left" className="lg:col-span-7">
            {result.applied_operations.length === 0 ? (
              <div className="text-xs text-slate-500">Identity transformation active — enable any operation on the left.</div>
            ) : (
              <div className="flex flex-wrap items-start gap-6">
                {result.applied_operations.map((op) => (
                  <div key={op.step}>
                    <div className="mb-1.5 flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono text-cyan-400">M{op.step}</span>
                      <span>{op.label}</span>
                      <span className="font-mono text-[11px] text-slate-500">(det={op.det.toFixed(2)})</span>
                    </div>
                    <MatrixView matrix={op.matrix} digits={3} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
