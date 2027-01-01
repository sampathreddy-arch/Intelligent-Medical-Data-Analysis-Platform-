import type { TransformResult } from '../../types/mediatrix';

export function TransformCanvas2D({ data }: { data: TransformResult }) {
  const sqOrig = data.geometry.unit_square_original ?? [];
  const sqTrans = data.geometry.unit_square_transformed ?? [];
  const cirOrig = data.geometry.unit_circle_original ?? [];
  const cirTrans = data.geometry.unit_circle_transformed ?? [];
  const basisT = data.geometry.basis_transformed ?? [[1, 0], [0, 1]];

  const allPts = [...sqOrig, ...sqTrans, ...cirTrans];
  const maxAbs = Math.max(2.5, ...allPts.flatMap(([x, y]) => [Math.abs(x), Math.abs(y)]));
  const bound = Math.min(8, Math.ceil(maxAbs * 1.25));
  const size = 430;
  const pad = 24;
  const scale = (size - 2 * pad) / (2 * bound);
  const toX = (x: number) => size / 2 + x * scale;
  const toY = (y: number) => size / 2 - y * scale;

  const polyStr = (pts: number[][]) => pts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' ');
  const ticks: number[] = [];
  for (let t = -bound; t <= bound; t++) {
    if (t !== 0) ticks.push(t);
  }

  const shapeColor = data.orientation_reversed ? '#F59E0B' : '#22D3EE';
  const shapeFill = data.orientation_reversed ? 'rgba(245, 158, 11, 0.16)' : 'rgba(34, 211, 238, 0.15)';

  return (
    <div className="overflow-hidden rounded-lg border border-[#1E2B40] bg-[#080E18]">
      <svg viewBox={`0 0 ${size} ${size}`} className="block h-full w-full max-h-[430px]" role="img" aria-label="Interactive 2D linear transformation plane">
        <defs>
          <marker id="tr-i" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="#10B981" />
          </marker>
          <marker id="tr-j" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="#F59E0B" />
          </marker>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={toX(t)} y1={pad} x2={toX(t)} y2={size - pad} stroke="#131E30" strokeWidth="1" />
            <line x1={pad} y1={toY(t)} x2={size - pad} y2={toY(t)} stroke="#131E30" strokeWidth="1" />
          </g>
        ))}

        {/* Transformed coordinate grid lines */}
        {[-2, -1, 0, 1, 2].map((g) => {
          const m = data.composite_matrix;
          const x1 = m[0][0] * -3 + m[0][1] * g;
          const y1 = m[1][0] * -3 + m[1][1] * g;
          const x2 = m[0][0] * 3 + m[0][1] * g;
          const y2 = m[1][0] * 3 + m[1][1] * g;
          const a1 = m[0][0] * g + m[0][1] * -3;
          const b1 = m[1][0] * g + m[1][1] * -3;
          const a2 = m[0][0] * g + m[0][1] * 3;
          const b2 = m[1][0] * g + m[1][1] * 3;
          return (
            <g key={`tg-${g}`} opacity="0.22">
              <line x1={toX(x1)} y1={toY(y1)} x2={toX(x2)} y2={toY(y2)} stroke={shapeColor} strokeWidth="0.9" />
              <line x1={toX(a1)} y1={toY(b1)} x2={toX(a2)} y2={toY(b2)} stroke={shapeColor} strokeWidth="0.9" />
            </g>
          );
        })}

        {/* Standard axes */}
        <line x1={pad} y1={size / 2} x2={size - pad} y2={size / 2} stroke="#334866" strokeWidth="1.2" />
        <line x1={size / 2} y1={pad} x2={size / 2} y2={size - pad} stroke="#334866" strokeWidth="1.2" />

        {/* Original Unit Circle & Square */}
        {cirOrig.length > 0 && (
          <polygon points={polyStr(cirOrig)} fill="none" stroke="#475569" strokeWidth="1.2" strokeDasharray="4 4" />
        )}
        {sqOrig.length > 0 && (
          <polygon points={polyStr(sqOrig)} fill="rgba(148, 163, 184, 0.06)" stroke="#64748B" strokeWidth="1.2" strokeDasharray="4 3" />
        )}

        {/* Transformed Unit Circle & Square */}
        {cirTrans.length > 0 && (
          <polygon points={polyStr(cirTrans)} fill="none" stroke="#60A5FA" strokeWidth="1.8" opacity="0.85" />
        )}
        {sqTrans.length > 0 && (
          <polygon points={polyStr(sqTrans)} fill={shapeFill} stroke={shapeColor} strokeWidth="2" />
        )}

        {/* Transformed Basis Vectors */}
        <line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(basisT[0][0])}
          y2={toY(basisT[0][1])}
          stroke="#10B981"
          strokeWidth="2.5"
          markerEnd="url(#tr-i)"
        />
        <line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(basisT[1][0])}
          y2={toY(basisT[1][1])}
          stroke="#F59E0B"
          strokeWidth="2.5"
          markerEnd="url(#tr-j)"
        />

        <text x={toX(basisT[0][0]) + 7} y={toY(basisT[0][1]) - 5} fill="#34D399" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
          T(î)
        </text>
        <text x={toX(basisT[1][0]) + 7} y={toY(basisT[1][1]) - 5} fill="#FBBF24" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
          T(ĵ)
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1A2538] bg-[#0A111D] px-3 py-2 text-[11px] font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-400">-- Original</span>
          <span className={data.orientation_reversed ? 'text-amber-300' : 'text-cyan-300'}>— Transformed</span>
          <span className="text-emerald-400">— T(î)</span>
          <span className="text-amber-300">— T(ĵ)</span>
        </div>
        <span>det(M) = {data.determinant.toFixed(4)}</span>
      </div>
    </div>
  );
}
