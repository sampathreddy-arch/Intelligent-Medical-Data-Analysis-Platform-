import type {
  DatasetAnalysis,
  DatasetObject,
  EigenResult,
  HealthInfo,
  LinearSolverResult,
  MatrixOpResult,
  RegressionResult,
  RootsResult,
  SvdResult,
  TransformResult,
  VectorResult,
  VerificationSuiteResult,
} from '../types/mediatrix';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof body?.error === 'string' ? body.error : `Request failed (${res.status}).`);
  }
  return body as T;
}

export const mediatrixApi = {
  health: () => requestJson<HealthInfo>('/api/health'),

  getDefaultDataset: (normalization = 'zscore', imputation = 'mean', patientIndex = 0) =>
    requestJson<{ dataset: DatasetObject; analysis: DatasetAnalysis }>(
      `/api/dataset/default?normalization=${encodeURIComponent(normalization)}&imputation=${encodeURIComponent(imputation)}&patient_index=${patientIndex}`
    ),

  uploadCsv: (csvText: string, normalization = 'zscore', imputation = 'mean') =>
    requestJson<{ dataset: DatasetObject; analysis: DatasetAnalysis }>('/api/dataset/csv', {
      method: 'POST',
      body: JSON.stringify({ csv_text: csvText, normalization, imputation }),
    }),

  analyzeDataset: (payload: {
    records: Array<Record<string, string | number | null>>;
    selected_features: string[];
    normalization: 'raw' | 'zscore' | 'minmax';
    imputation: 'mean' | 'median' | 'zero';
    patient_index: number;
  }) =>
    requestJson<DatasetAnalysis>('/api/dataset/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  computeVectors: (payload: { u: number[]; v: number[]; w?: number[]; scalar: number }) =>
    requestJson<VectorResult>('/api/vectors/compute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  operateMatrix: (payload: { operation: string; matrix_a: number[][]; matrix_b?: number[][] }) =>
    requestJson<MatrixOpResult>('/api/matrix/operate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  solveLinear: (payload: { a: number[][]; b: number[]; method: 'gaussian' | 'gauss_jordan' | 'lu_doolittle' }) =>
    requestJson<LinearSolverResult>('/api/solver/linear', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  computeTransform: (payload: { dimension: 2 | 3; operations: Array<Record<string, unknown>> }) =>
    requestJson<TransformResult>('/api/transform/compute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  computeEigen: (matrix: number[][]) =>
    requestJson<EigenResult>('/api/eigen/compute', {
      method: 'POST',
      body: JSON.stringify({ matrix }),
    }),

  computeSvd: (matrix: number[][], rankK: number) =>
    requestJson<SvdResult>('/api/svd/compute', {
      method: 'POST',
      body: JSON.stringify({ matrix, rank_k: rankK }),
    }),

  computeRegression: (payload: { x: number[]; y: number[]; degree: number; eval_x: number }) =>
    requestJson<RegressionResult>('/api/modelling/regression', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  computeRoots: (payload: { coefficients_desc: number[]; eval_x: number }) =>
    requestJson<RootsResult>('/api/modelling/roots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runVerificationSuite: () =>
    requestJson<VerificationSuiteResult>('/api/verify/run', { method: 'POST' }),
};
