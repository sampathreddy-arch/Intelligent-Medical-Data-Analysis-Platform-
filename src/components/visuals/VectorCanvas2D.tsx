import type { VectorResult } from '../../types/mediatrix';

export function VectorCanvas2D({
  data,
  showParallelogram,
  showProjection,
  showSum,
  showDiff,
}: {
  data: VectorResult;
  showParallelogram: boolean;
  showProjection: boolean;
  showSum: boolean;
  showDiff: boolean;
}) {
  const [ux, uy] = [data.u[0] ?? 0, data.u[1] ?? 0];
  const [vx, vy] = [data.v[0] ?? 0, data.v[1] ?? 0];
  const sx = ux + vx;
  const sy = uy + vy;
  const dx = ux - vx;
  const dy = uy - vy;
  const px = data.projection.vector?.[0] ?? 0;
  const py = data.projection.vector?.[1] ?? 0;

  const maxAbs = Math.max(
    4,
    Math.abs(ux),
    Math.abs(uy),
    Math.abs(vx),
    Math.abs(vy),
    showSum ? Math.abs(sx) : 0,
    showSum ? Math.abs(sy) : 0,
    showDiff ? Math.abs(dx) : 0,
    showDiff ? Math.abs(dy) : 0
  );
  const bound = Math.ceil(maxAbs * 1.25);
  const size = 420;
  const pad = 28;
  const scale = (size - 2 * pad) / (2 * bound);
  const toX = (x: number) => size / 2 + x * scale;
  const toY = (y: number) => size / 2 - y * scale;

  const gridStep = bound <= 8 ? 1 : bound <= 16 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = -bound; t <= bound; t += gridStep) {
    if (t !== 0) ticks.push(t);
  }

  const arrow = (x1: number, y1: number, x2: number, y2: number, color: string, id: string, dashed = false) => (
    <line
      x1={toX(x1)}
      y1={toY(y1)}
      x2={toX(x2)}
      y2={toY(y2)}
      stroke={color}
      strokeWidth={dashed ? 1.5 : 2.5}
      strokeDasharray={dashed ? '5 4' : undefined}
      markerEnd={`url(#${id})`}
    />
  );

  // Angle arc between u and v
  let arcPath = '';
  if (data.magnitude_u > 1e-6 && data.magnitude_v > 1e-6) {
    const a1 = Math.atan2(uy, ux);
    const a2 = Math.atan2(vy, vx);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    const rPx = Math.min(34, Math.min(data.magnitude_u, data.magnitude_v) * scale * 0.45);
    if (rPx > 8) {
      const startX = size / 2 + Math.cos(a1) * rPx;
      const startY = size / 2 - Math.sin(a1) * rPx;
      const endX = size / 2 + Math.cos(a1 + diff) * rPx;
      const endY = size / 2 - Math.sin(a1 + diff) * rPx;
      const sweep = diff >= 0 ? 0 : 1;
      arcPath = `M ${startX} ${startY} A ${rPx} ${rPx} 0 0 ${sweep} ${endX} ${endY}`;
    }
  }

  return (
    <div className="relative overflow-hidden rounded-lg border border-[#1E2B40] bg-[#080E18]">
      <svg viewBox={`0 0 ${size} ${size}`} className="block h-full w-full max-h-[420px]" role="img" aria-label="Interactive 2D vector geometry plane">
        <defs>
          <marker id="arr-u" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="#22D3EE" />
          </marker>
          <marker id="arr-v" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="#3B82F6" />
          </marker>
          <marker id="arr-sum" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="#10B981" />
          </marker>
          <marker id="arr-diff" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="#F59E0B" />
          </marker>
          <marker id="arr-proj" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
            <polygon points="0 0, 7 3, 0 6" fill="#E879F9" />
          </marker>
        </defs>

        {/* Grid lines */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={toX(t)} y1={pad} x2={toX(t)} y2={size - pad} stroke="#141F31" strokeWidth="1" />
            <line x1={pad} y1={toY(t)} x2={size - pad} y2={toY(t)} stroke="#141F31" strokeWidth="1" />
            <text x={toX(t)} y={size / 2 + 13} textAnchor="middle" fill="#4B5D7A" fontSize="9" fontFamily="IBM Plex Mono, monospace">
              {t}
            </text>
            <text x={size / 2 - 6} y={toY(t) + 3} textAnchor="end" fill="#4B5D7A" fontSize="9" fontFamily="IBM Plex Mono, monospace">
              {t}
            </text>
          </g>
        ))}

        {/* Coordinate Axes */}
        <line x1={pad} y1={size / 2} x2={size - pad} y2={size / 2} stroke="#334866" strokeWidth="1.25" />
        <line x1={size / 2} y1={pad} x2={size / 2} y2={size - pad} stroke="#334866" strokeWidth="1.25" />
        <text x={size - pad + 8} y={size / 2 + 3} fill="#64748B" fontSize="11" fontFamily="IBM Plex Mono, monospace">x</text>
        <text x={size / 2} y={pad - 8} textAnchor="middle" fill="#64748B" fontSize="11" fontFamily="IBM Plex Mono, monospace">y</text>

        {/* Parallelogram spanned by u and v */}
        {showParallelogram && (
          <polygon
            points={`${toX(0)},${toY(0)} ${toX(ux)},${toY(uy)} ${toX(sx)},${toY(sy)} ${toX(vx)},${toY(vy)}`}
            fill="rgba(34, 211, 238, 0.10)"
            stroke="rgba(34, 211, 238, 0.35)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
        )}

        {/* Projection line & orthogonal drop */}
        {showProjection && data.projection.vector && (
          <g>
            <line
              x1={toX(ux)}
              y1={toY(uy)}
              x2={toX(px)}
              y2={toY(py)}
              stroke="#E879F9"
              strokeWidth="1.25"
              strokeDasharray="4 4"
              opacity="0.8"
            />
            {arrow(0, 0, px, py, '#E879F9', 'arr-proj')}
            <circle cx={toX(px)} cy={toY(py)} r="3.5" fill="#E879F9" />
          </g>
        )}

        {/* Angle Arc */}
        {arcPath && <path d={arcPath} fill="none" stroke="#94A3B8" strokeWidth="1.25" opacity="0.8" />}

        {/* Optional Sum & Difference vectors */}
        {showSum && arrow(0, 0, sx, sy, '#10B981', 'arr-sum', true)}
        {showDiff && arrow(0, 0, dx, dy, '#F59E0B', 'arr-diff', true)}

        {/* Primary Vectors u & v */}
        {arrow(0, 0, vx, vy, '#3B82F6', 'arr-v')}
        {arrow(0, 0, ux, uy, '#22D3EE', 'arr-u')}

        {/* Labels */}
        <text x={toX(ux) + 8} y={toY(uy) - 6} fill="#22D3EE" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
          u({ux.toFixed(1)}, {uy.toFixed(1)})
        </text>
        <text x={toX(vx) + 8} y={toY(vy) + 12} fill="#60A5FA" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
          v({vx.toFixed(1)}, {vy.toFixed(1)})
        </text>
        {showSum && (
          <text x={toX(sx) + 6} y={toY(sy) - 4} fill="#34D399" fontSize="10" fontFamily="IBM Plex Mono, monospace">
            u+v
          </text>
        )}
        {showDiff && (
          <text x={toX(dx) + 6} y={toY(dy) + 10} fill="#FBBF24" fontSize="10" fontFamily="IBM Plex Mono, monospace">
            u−v
          </text>
        )}
      </svg>

      {/* Clean legend inside footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1A2538] bg-[#0A111D] px-3 py-2 text-[11px] font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-cyan-300">— u</span>
          <span className="text-blue-400">— v</span>
          {showSum && <span className="text-emerald-400">-- u+v</span>}
          {showDiff && <span className="text-amber-300">-- u−v</span>}
          {showProjection && <span className="text-fuchsia-400">— projᵥ(u)</span>}
        </div>
        {data.angle_deg !== null && <span>θ = {data.angle_deg.toFixed(2)}°</span>}
      </div>
    </div>
  );
}
