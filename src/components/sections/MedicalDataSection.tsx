import { useRef, useState } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { mediatrixApi } from '../../lib/api';
import type { DatasetAnalysis, DatasetObject } from '../../types/mediatrix';
import {
  ErrorNotice,
  FormulaLine,
  MatrixView,
  MetricReadout,
  Panel,
  SectionHeader,
  SegmentedTabs,
  VerificationLabel,
} from '../ui/ScientificPrimitives';

function corrColor(r: number): string {
  // Diverging cool-slate -> cyan (positive) / amber-rose (negative)
  const clamped = Math.max(-1, Math.min(1, r));
  if (clamped >= 0) {
    const a = 0.08 + clamped * 0.78;
    return `rgba(6, 182, 212, ${a.toFixed(2)})`;
  }
  const a = 0.08 + Math.abs(clamped) * 0.72;
  return `rgba(245, 158, 11, ${a.toFixed(2)})`;
}

export function MedicalDataSection({
  dataset,
  analysis,
  onDatasetChange,
}: {
  dataset: DatasetObject | null;
  analysis: DatasetAnalysis | null;
  onDatasetChange: (ds: DatasetObject, an: DatasetAnalysis) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(
    analysis?.features ?? dataset?.features ?? []
  );
  const [normalization, setNormalization] = useState<'raw' | 'zscore' | 'minmax'>(
    analysis?.normalization ?? 'zscore'
  );
  const [imputation, setImputation] = useState<'mean' | 'median' | 'zero'>(
    analysis?.imputation ?? 'mean'
  );
  const [patientIndex, setPatientIndex] = useState(analysis?.patient_vector.index ?? 0);
  const [dataTab, setDataTab] = useState<'preview' | 'matrix' | 'stats'>('preview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async (
    records: Array<Record<string, string | number | null>>,
    feats: string[],
    norm: 'raw' | 'zscore' | 'minmax',
    imp: 'mean' | 'median' | 'zero',
    pIdx: number,
    nextDataset?: DatasetObject
  ) => {
    setError(null);
    setLoading(true);
    try {
      const res = await mediatrixApi.analyzeDataset({
        records,
        selected_features: feats,
        normalization: norm,
        imputation: imp,
        patient_index: pIdx,
      });
      onDatasetChange(nextDataset ?? dataset!, res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze dataset.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFeature = (feat: string) => {
    if (!dataset) return;
    const exists = selectedFeatures.includes(feat);
    const next = exists
      ? selectedFeatures.filter((f) => f !== feat)
      : [...selectedFeatures, feat];
    if (next.length < 2) {
      setError('Select at least 2 numerical medical features for matrix analysis.');
      return;
    }
    setSelectedFeatures(next);
    runAnalysis(dataset.records, next, normalization, imputation, patientIndex);
  };

  const handleCsvUpload = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const text = await file.text();
      const res = await mediatrixApi.uploadCsv(text, normalization, imputation);
      setSelectedFeatures(res.dataset.features);
      setPatientIndex(0);
      onDatasetChange(res.dataset, res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse uploaded CSV.');
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleResetDefault = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await mediatrixApi.getDefaultDataset(normalization, imputation, 0);
      setSelectedFeatures(res.dataset.features);
      setPatientIndex(0);
      onDatasetChange(res.dataset, res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load default synthetic cohort.');
    } finally {
      setLoading(false);
    }
  };

  if (!dataset || !analysis) {
    return (
      <div className="space-y-4">
        <SectionHeader
          eyebrow="Section 01"
          title="Medical Data Analysis"
          description="Loading synthetic 60×7 medical cohort from the Python computation engine…"
        />
        <ErrorNotice message={error} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Section 01"
        title="Medical Data Analysis"
        description="Ingest CSV cohorts or explore the default 60×7 synthetic medical dataset. Validate missing values, apply Z-score or Min-Max normalization, inspect Pearson correlations, and represent patients as vectors inside a feature matrix."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleCsvUpload(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#24344D] bg-[#121B2B] px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-cyan-500/60 hover:text-cyan-200 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload CSV
            </button>
            <button
              type="button"
              onClick={handleResetDefault}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#24344D] bg-[#0D1420] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset 60×7 Cohort
            </button>
          </>
        }
      />

      <ErrorNotice message={error} />

      {/* Top Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 rounded-xl border border-[#1E2B40] bg-[#0D1420] p-5 sm:grid-cols-4">
        <MetricReadout
          label="Matrix Dimensions (m × n)"
          value={`${analysis.dimensions.rows} × ${analysis.dimensions.cols}`}
          tone="cyan"
          subtext={dataset.is_synthetic ? 'Synthetic educational cohort' : 'Uploaded CSV dataset'}
        />
        <MetricReadout
          label="Missing Values Detected"
          value={analysis.total_missing}
          tone={analysis.total_missing === 0 ? 'emerald' : 'amber'}
          subtext={`Strategy: ${imputation} imputation`}
        />
        <MetricReadout
          label="Normalization Mode"
          value={normalization === 'zscore' ? 'Z-Score' : normalization === 'minmax' ? 'Min-Max' : 'Raw'}
          subtext={normalization === 'zscore' ? '(x − μ) / σ' : normalization === 'minmax' ? '(x − min) / (max − min)' : 'Unscaled'}
        />
        <div className="py-1">
          <div className="text-xs text-slate-400">Matrix Verification</div>
          <div className="mt-2 space-y-1">
            <VerificationLabel
              passed={analysis.verification.correlation_diagonal_check && analysis.verification.correlation_symmetry_max_err < 1e-10}
              passText="R = Rᵀ, diag(R) = 1"
            />
            {analysis.verification.zscore_mean_check !== null && (
              <div className="font-mono text-[11px] text-slate-500">
                max |μ_z| = {analysis.verification.zscore_mean_check.toExponential(1)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Controls Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Panel
          title="Preprocessing & Feature Selection"
          subtitle="Changes trigger live Python recomputation across the shared dataset"
          className="xl:col-span-5"
        >
          <div className="space-y-5">
            <div>
              <div className="mb-2 text-xs font-medium text-slate-300">Normalization Method</div>
              <SegmentedTabs
                value={normalization}
                onChange={(next) => {
                  setNormalization(next);
                  runAnalysis(dataset.records, selectedFeatures, next, imputation, patientIndex);
                }}
                options={[
                  { value: 'raw', label: 'Raw' },
                  { value: 'zscore', label: 'Z-Score' },
                  { value: 'minmax', label: 'Min-Max' },
                ]}
              />
            </div>

            <div>
              <div className="mb-2 text-xs font-medium text-slate-300">Missing-Value Imputation</div>
              <SegmentedTabs
                value={imputation}
                onChange={(next) => {
                  setImputation(next);
                  runAnalysis(dataset.records, selectedFeatures, normalization, next, patientIndex);
                }}
                options={[
                  { value: 'mean', label: 'Mean' },
                  { value: 'median', label: 'Median' },
                  { value: 'zero', label: 'Zero' },
                ]}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Active Numerical Features</span>
                <span className="font-mono text-slate-500">
                  {selectedFeatures.length} / {dataset.features.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {dataset.features.map((feat) => {
                  const checked = selectedFeatures.includes(feat);
                  const miss = analysis.missing_report[feat] ?? 0;
                  return (
                    <label
                      key={feat}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                        checked
                          ? 'border-cyan-500/40 bg-cyan-500/10 text-slate-100'
                          : 'border-[#1E2B40] bg-[#0A111D] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleFeature(feat)}
                          className="accent-cyan-400"
                        />
                        <span className="truncate">{feat.replace(/_/g, ' ')}</span>
                      </span>
                      {miss > 0 && <span className="font-mono text-[10px] text-amber-300">{miss} NA</span>}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#1A2538] pt-3">
              <FormulaLine label="Z-score" formula="zᵢⱼ = (xᵢⱼ − μⱼ) / σⱼ" />
              <FormulaLine label="Min-Max" formula="sᵢⱼ = (xᵢⱼ − x_min) / (x_max − x_min)" />
              <FormulaLine label="Pearson r" formula="r = Σ(x−x̄)(y−ȳ) / (√Σ(x−x̄)² √Σ(y−ȳ)²)" />
            </div>
          </div>
        </Panel>

        {/* Correlation Heatmap */}
        <Panel
          title="Pearson Correlation Matrix (R)"
          subtitle="Computed manually in Python from imputed feature columns"
          className="xl:col-span-7"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] border-separate border-spacing-1 text-center font-mono text-[11px] tabular-nums">
              <thead>
                <tr>
                  <th className="p-1.5 text-left text-slate-500">Feature</th>
                  {analysis.features.map((f) => (
                    <th key={f} className="max-w-[78px] truncate p-1.5 font-medium text-slate-300" title={f}>
                      {f.split('_')[0].slice(0, 7)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {analysis.correlation_matrix.map((row, i) => (
                  <tr key={analysis.features[i]}>
                    <td className="p-1.5 text-left text-slate-300 whitespace-nowrap">
                      {analysis.features[i].replace(/_/g, ' ')}
                    </td>
                    {row.map((val, j) => (
                      <td
                        key={j}
                        title={`${analysis.features[i]} vs ${analysis.features[j]}: r = ${val.toFixed(4)}`}
                        className="rounded px-1.5 py-2.5 text-slate-100"
                        style={{ backgroundColor: corrColor(val) }}
                      >
                        {val.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1A2538] pt-3 text-xs text-slate-400">
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="text-amber-300">−1.0 Negative</span>
              <span className="text-slate-500">0.0 Uncorrelated</span>
              <span className="text-cyan-300">+1.0 Positive</span>
            </div>
            {analysis.top_correlations[0] && (
              <span>
                Strongest pair:{' '}
                <strong className="text-slate-200">
                  {analysis.top_correlations[0].feature_a.replace(/_/g, ' ')} &amp;{' '}
                  {analysis.top_correlations[0].feature_b.replace(/_/g, ' ')}
                </strong>{' '}
                (r = {analysis.top_correlations[0].r.toFixed(3)})
              </span>
            )}
          </div>
        </Panel>
      </div>

      {/* Patient Vector Representation */}
      <Panel
        title="Patient Vector Representation"
        subtitle="Inspect any patient row as a column vector p ∈ ℝⁿ before and after normalization"
        right={
          <div className="flex items-center gap-3">
            <label htmlFor="patient-slider" className="text-xs text-slate-400 whitespace-nowrap">
              Patient {analysis.patient_vector.patient_id}
            </label>
            <input
              id="patient-slider"
              type="range"
              min={0}
              max={analysis.dimensions.rows - 1}
              value={patientIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setPatientIndex(idx);
                runAnalysis(dataset.records, selectedFeatures, normalization, imputation, idx);
              }}
              className="med-slider w-36"
            />
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>Raw vector p_raw ({analysis.patient_vector.patient_id})</span>
              <span className="font-mono text-slate-300">‖p_raw‖₂ = {analysis.patient_vector.raw_norm.toFixed(3)}</span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-[#1A2538] bg-[#080E18] p-3">
              <div className="flex gap-4 font-mono text-xs tabular-nums">
                {analysis.features.map((f, i) => (
                  <div key={f} className="min-w-[74px]">
                    <div className="truncate text-[10px] text-slate-500">{f.split('_')[0]}</div>
                    <div className="mt-1 text-slate-100">{analysis.patient_vector.raw[i]?.toFixed(2)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>Normalized vector p_norm ({normalization})</span>
              <span className="font-mono text-cyan-300">‖p_norm‖₂ = {analysis.patient_vector.normalized_norm.toFixed(3)}</span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-[#1A2538] bg-[#080E18] p-3">
              <div className="flex gap-4 font-mono text-xs tabular-nums">
                {analysis.features.map((f, i) => (
                  <div key={f} className="min-w-[74px]">
                    <div className="truncate text-[10px] text-slate-500">{f.split('_')[0]}</div>
                    <div className="mt-1 text-cyan-300">{analysis.patient_vector.normalized[i]?.toFixed(4)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Dataset Records / Full Matrix / Statistics */}
      <Panel
        title="Dataset Inspection"
        subtitle={`Showing ${analysis.dimensions.rows} patient rows × ${analysis.dimensions.cols} numerical columns`}
        right={
          <SegmentedTabs
            value={dataTab}
            onChange={setDataTab}
            options={[
              { value: 'preview', label: 'Normalized Records' },
              { value: 'stats', label: 'Statistical Summary' },
              { value: 'matrix', label: 'Covariance Matrix' },
            ]}
          />
        }
      >
        {dataTab === 'preview' && (
          <div className="max-h-[340px] overflow-auto">
            <table className="w-full min-w-[680px] border-collapse text-right font-mono text-xs tabular-nums">
              <thead className="sticky top-0 bg-[#0D1420] text-slate-400">
                <tr className="border-b border-[#1E2B40]">
                  <th className="py-2 pr-3 text-left font-sans font-medium">Patient ID</th>
                  {analysis.features.map((f) => (
                    <th key={f} className="px-2.5 py-2 font-sans font-medium whitespace-nowrap">
                      {f.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#151F30]">
                {analysis.normalized_preview.slice(0, 60).map((row, idx) => (
                  <tr
                    key={String(row.Patient_ID)}
                    className={idx === patientIndex ? 'bg-cyan-500/10 text-cyan-200' : 'hover:bg-[#111A29] text-slate-300'}
                  >
                    <td className="py-1.5 pr-3 text-left font-medium text-slate-200">{String(row.Patient_ID)}</td>
                    {analysis.features.map((f) => (
                      <td key={f} className="px-2.5 py-1.5">
                        {typeof row[f] === 'number' ? (row[f] as number).toFixed(4) : '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {dataTab === 'stats' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-right font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#1E2B40] text-slate-400">
                  <th className="py-2 pr-3 text-left font-sans font-medium">Feature</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Missing</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Mean</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Std Dev</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Min</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Q1</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Median</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Q3</th>
                  <th className="px-2.5 py-2 font-sans font-medium">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#151F30]">
                {analysis.statistics.map((st) => (
                  <tr key={st.feature} className="text-slate-300 hover:bg-[#111A29]">
                    <td className="py-2 pr-3 text-left font-sans font-medium text-slate-100">{st.feature.replace(/_/g, ' ')}</td>
                    <td className={`px-2.5 py-2 ${st.missing > 0 ? 'text-amber-300' : 'text-slate-500'}`}>{st.missing}</td>
                    <td className="px-2.5 py-2 text-cyan-300">{st.mean.toFixed(2)}</td>
                    <td className="px-2.5 py-2">{st.std.toFixed(2)}</td>
                    <td className="px-2.5 py-2">{st.min.toFixed(2)}</td>
                    <td className="px-2.5 py-2">{st.q1.toFixed(2)}</td>
                    <td className="px-2.5 py-2">{st.median.toFixed(2)}</td>
                    <td className="px-2.5 py-2">{st.q3.toFixed(2)}</td>
                    <td className="px-2.5 py-2">{st.max.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {dataTab === 'matrix' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              Sample covariance matrix Σ = (1 / (m − 1)) · X_cᵀ X_c on the active {normalization} matrix (used directly by Section 05 Eigen Explorer).
            </p>
            <MatrixView matrix={analysis.covariance_matrix} digits={3} highlightDiag />
          </div>
        )}
      </Panel>
    </div>
  );
}
