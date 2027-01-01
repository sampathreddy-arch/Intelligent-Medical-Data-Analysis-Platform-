import React from 'react';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';

export function formatSci(val: number | null | undefined, digits = 4): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  if (abs === 0) return '0';
  if (abs < 1e-4 || abs >= 1e6) return val.toExponential(2);
  return val.toFixed(digits);
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#1E2B40] pb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="font-mono text-cyan-400">{eyebrow}</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl [text-wrap:balance]">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  right,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-[#1E2B40] bg-[#0D1420] p-5 ${className}`}
    >
      {(title || right) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-sm font-semibold text-slate-100">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function MetricReadout({
  label,
  value,
  unit,
  tone = 'default',
  subtext,
}: {
  label: string;
  value: string | number;
  unit?: string;
  tone?: 'default' | 'cyan' | 'emerald' | 'amber' | 'rose';
  subtext?: string;
}) {
  const toneClass = {
    default: 'text-slate-100',
    cyan: 'text-cyan-300',
    emerald: 'text-emerald-400',
    amber: 'text-amber-300',
    rose: 'text-rose-400',
  }[tone];

  return (
    <div className="py-1">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`mt-1 flex items-baseline gap-1.5 font-mono text-xl font-semibold tabular-nums ${toneClass}`}>
        <span>{value}</span>
        {unit && <span className="text-xs font-normal text-slate-500">{unit}</span>}
      </div>
      {subtext && <div className="mt-0.5 text-xs text-slate-500">{subtext}</div>}
    </div>
  );
}

export function MatrixView({
  matrix,
  label,
  digits = 4,
  maxCols = 10,
  highlightDiag = false,
}: {
  matrix: number[][] | null | undefined;
  label?: string;
  digits?: number;
  maxCols?: number;
  highlightDiag?: boolean;
}) {
  if (!matrix || matrix.length === 0) {
    return <span className="text-xs text-slate-500">Empty</span>;
  }
  const cols = matrix[0]?.length ?? 0;
  return (
    <div className="inline-block max-w-full overflow-x-auto align-middle">
      {label && <div className="mb-1.5 text-xs text-slate-400">{label}</div>}
      <div className="inline-flex items-stretch">
        <div className="w-2 rounded-l border-y border-l border-slate-500/80" aria-hidden="true" />
        <table className="border-collapse font-mono text-xs tabular-nums">
          <tbody>
            {matrix.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.slice(0, maxCols).map((val, cIdx) => {
                  const isDiag = highlightDiag && rIdx === cIdx;
                  return (
                    <td
                      key={cIdx}
                      className={`px-2.5 py-1 text-right whitespace-nowrap ${
                        isDiag
                          ? 'text-cyan-300 font-semibold'
                          : Math.abs(val) < 1e-10
                          ? 'text-slate-600'
                          : 'text-slate-200'
                      }`}
                    >
                      {formatSci(val, digits)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="w-2 rounded-r border-y border-r border-slate-500/80" aria-hidden="true" />
      </div>
      {cols > maxCols && (
        <div className="mt-1 text-[11px] text-slate-500">Showing first {maxCols} of {cols} columns</div>
      )}
    </div>
  );
}

export function FormulaLine({ label, formula }: { label: string; formula: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1A2538] py-2 text-xs last:border-b-0">
      <span className="text-slate-400">{label}</span>
      <code className="font-mono text-cyan-300">{formula}</code>
    </div>
  );
}

export function VerificationLabel({
  passed,
  passText = 'Verified',
  failText = 'Check Failed',
}: {
  passed: boolean;
  passText?: string;
  failText?: string;
}) {
  return passed ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      <span>{passText}</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{failText}</span>
    </span>
  );
}

export function ErrorNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
      <span>{message}</span>
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (next: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-[#1E2B40] bg-[#0A101B] p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              active
                ? 'bg-[#162236] text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
