export type SectionId =
  | 'command'
  | 'data'
  | 'vectors'
  | 'matrices'
  | 'transforms'
  | 'eigen_svd'
  | 'modelling';

export interface MemberMeta {
  id: SectionId;
  order: number;
  code: string;
  title: string;
  shortTitle: string;
  role: string;
  summary: string;
  algorithms: string[];
}

export const TEAM_MEMBERS: MemberMeta[] = [
  {
    id: 'data',
    order: 1,
    code: '01',
    title: 'Medical Data Analysis',
    shortTitle: 'Medical Data',
    role: 'Data Ingestion & Preprocessing Lead',
    summary: 'CSV upload, synthetic 60×7 cohort, missing-value checks, Z-score/Min-Max scaling, Pearson correlations, and matrix representation.',
    algorithms: ['Z-Score Standardization', 'Min-Max Scaling', 'Pearson Correlation', 'Covariance Matrix'],
  },
  {
    id: 'vectors',
    order: 2,
    code: '02',
    title: 'Vector Laboratory',
    shortTitle: 'Vector Lab',
    role: 'Vector Geometry Lead',
    summary: 'Interactive 2D/3D vector algebra covering dot and cross products, norms, angles, projections, orthogonality, and linear independence.',
    algorithms: ['Dot & Cross Product', 'Orthogonal Projection', 'Angle & Unit Vectors', 'RREF Rank Independence'],
  },
  {
    id: 'matrices',
    order: 3,
    code: '03',
    title: 'Matrix Laboratory & Linear Solver',
    shortTitle: 'Matrix & Solver',
    role: 'Matrix Systems Lead',
    summary: 'Complete matrix operations plus manual Gaussian elimination, Gauss-Jordan RREF, Doolittle LU decomposition, and Rouché–Capelli classification.',
    algorithms: ['Gaussian Elimination', 'Gauss-Jordan RREF', 'Doolittle LU', 'Rouché–Capelli Theorem'],
  },
  {
    id: 'transforms',
    order: 4,
    code: '04',
    title: 'Transformation Studio',
    shortTitle: 'Transformations',
    role: 'Geometric Transformations Lead',
    summary: 'Real-time 2D/3D rotations, scaling, reflections, shearing, composite matrices, determinant scaling factors, and orthogonality analysis.',
    algorithms: ['Composite Matrix Products', 'Determinant Area/Volume', 'Orientation Reversal', 'Orthogonality Check'],
  },
  {
    id: 'eigen_svd',
    order: 5,
    code: '05',
    title: 'Eigenvalue & SVD Studio',
    shortTitle: 'Eigen & SVD',
    role: 'Spectral Decomposition Lead',
    summary: 'Jacobi rotations for symmetric matrices, characteristic polynomials, manual thin SVD, low-rank approximation on the 60×7 cohort, and energy curves.',
    algorithms: ['Jacobi Rotations', 'Faddeev–LeVerrier', 'Manual SVD (A = UΣVᵀ)', 'Low-Rank Approximation'],
  },
  {
    id: 'modelling',
    order: 6,
    code: '06',
    title: 'Mathematical Modelling & Verification',
    shortTitle: 'Modelling & Tests',
    role: 'Modelling & Verification Lead',
    summary: 'Polynomial least-squares regression via normal equations, Horner evaluation, Aberth–Ehrlich root finding, and live Python verification testing.',
    algorithms: ['Normal Equations', "Horner's Method", 'Aberth–Ehrlich Roots', 'Automated Verification'],
  },
];

export interface HealthInfo {
  python_version: string;
  libraries: Record<string, boolean>;
  engine: string;
}

export interface FeatureMetadata {
  key: string;
  label: string;
  unit: string;
  description: string;
}

export interface DatasetObject {
  name: string;
  is_synthetic: boolean;
  seed?: number;
  features: string[];
  feature_metadata: FeatureMetadata[];
  records: Array<Record<string, string | number | null>>;
  missing_values: Record<string, number>;
  total_missing: number;
}

export interface FeatureStat {
  feature: string;
  missing: number;
  count: number;
  mean: number;
  std: number;
  variance: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

export interface DatasetAnalysis {
  dimensions: { rows: number; cols: number };
  features: string[];
  normalization: 'raw' | 'zscore' | 'minmax';
  imputation: 'mean' | 'median' | 'zero';
  missing_report: Record<string, number>;
  total_missing: number;
  statistics: FeatureStat[];
  correlation_matrix: number[][];
  covariance_matrix: number[][];
  top_correlations: Array<{ feature_a: string; feature_b: string; r: number; abs_r: number }>;
  normalized_preview: Array<Record<string, string | number>>;
  raw_matrix: number[][];
  normalized_matrix: number[][];
  patient_vector: {
    index: number;
    patient_id: string;
    raw: number[];
    normalized: number[];
    raw_norm: number;
    normalized_norm: number;
  };
  verification: {
    correlation_diagonal_check: boolean;
    correlation_symmetry_max_err: number;
    zscore_mean_check: number | null;
  };
}

export interface VectorResult {
  dimension: number;
  u: number[];
  v: number[];
  scalar: number;
  addition: number[];
  subtraction: number[];
  scaled_u: number[];
  scaled_v: number[];
  dot_product: number;
  magnitude_u: number;
  magnitude_v: number;
  unit_u: number[] | null;
  unit_v: number[] | null;
  cos_theta: number | null;
  angle_rad: number | null;
  angle_deg: number | null;
  is_orthogonal: boolean;
  cross_product: number[] | null;
  cross_magnitude: number | null;
  cross_orthogonality_check: { u_dot_cross: number; v_dot_cross: number } | null;
  projection: {
    scalar: number | null;
    vector: number[] | null;
    orthogonal_component: number[] | null;
    orthogonality_residual: number | null;
  };
  linear_independence: {
    rank: number;
    vector_count: number;
    is_independent: boolean;
    classification: string;
  };
  verification: {
    cauchy_schwarz_holds: boolean;
    triangle_inequality_holds: boolean;
    unit_u_norm_err: number | null;
    unit_v_norm_err: number | null;
  };
  steps: Array<{ title: string; formula: string; detail: string }>;
}

export interface StepItem {
  operation: string;
  detail: string;
  matrix?: number[][] | null;
}

export interface MatrixOpResult {
  operation: string;
  definition: string;
  formula: string;
  result_matrix: number[][] | null;
  result_scalar: number | null;
  steps: StepItem[];
  verification: Record<string, unknown>;
}

export interface LinearSolverResult {
  method: string;
  shape: [number, number];
  rank_a: number;
  rank_augmented: number;
  classification: 'unique' | 'infinite' | 'inconsistent';
  classification_label: string;
  explanation: string;
  solution: number[] | null;
  parametric_expressions: string[] | null;
  rref_augmented: number[][];
  lu: {
    L: number[][];
    U: number[][];
    y_intermediate: number[];
    factorization_error: number;
  } | null;
  method_note: string | null;
  steps: StepItem[];
  verification: {
    residual_vector: number[] | null;
    residual_norm_l2: number | null;
    verified: boolean;
    tolerance: number;
  };
}

export interface TransformOperation {
  id: string;
  type: 'rotation' | 'scaling' | 'reflection' | 'shearing';
  enabled: boolean;
  label: string;
  angle_deg?: number;
  axis?: string;
  sx?: number;
  sy?: number;
  sz?: number;
  kx?: number;
  ky?: number;
  kz?: number;
}

export interface TransformResult {
  dimension: 2 | 3;
  composite_matrix: number[][];
  applied_operations: Array<{
    step: number;
    type: string;
    label: string;
    matrix: number[][];
    det: number;
  }>;
  determinant: number;
  measure_label: string;
  scale_factor: number;
  orientation_reversed: boolean;
  is_degenerate: boolean;
  is_orthogonal: boolean;
  orthogonality_error: number;
  preserves_lengths: boolean;
  preserves_angles: boolean;
  geometry: {
    basis_original: number[][];
    basis_transformed: number[][];
    unit_square_original?: number[][];
    unit_square_transformed?: number[][];
    unit_circle_original?: number[][];
    unit_circle_transformed?: number[][];
    unit_cube_original?: number[][];
    unit_cube_transformed?: number[][];
  };
}

export interface EigenResult {
  method: string;
  is_symmetric: boolean;
  dimension: number;
  eigenvalues: number[];
  complex_eigenvalues?: string[];
  eigenvectors: number[][] | null;
  diagonal_matrix: number[][] | null;
  reconstructed_matrix: number[][] | null;
  characteristic_polynomial: number[];
  iterations: Array<{
    iteration: number;
    pivot?: [number, number];
    angle_deg?: number;
    off_diag_max?: number;
    note?: string;
  }>;
  verification: {
    max_eigen_residual?: number;
    residuals?: number[];
    reconstruction_error_frob?: number | null;
    orthogonality_error_frob?: number | null;
    trace_check_diff?: number;
    verified: boolean;
  };
  note: string;
}

export interface SvdResult {
  shape: [number, number];
  economy_rank: number;
  retained_rank_k: number;
  singular_values: number[];
  sigma_matrix: number[][];
  U_preview: number[][];
  U_is_truncated: boolean;
  Vt: number[][];
  A_k_preview: number[][];
  original_preview: number[][];
  energy_curve: Array<{
    component: string;
    index: number;
    singular_value: number;
    energy_pct: number;
    cumulative_pct: number;
  }>;
  retained_energy_pct: number;
  compression: {
    original_entries: number;
    compressed_entries: number;
    ratio: number;
    space_saving_pct: number;
  };
  verification: {
    full_reconstruction_error: number;
    low_rank_reconstruction_error: number;
    low_rank_relative_error_pct: number;
    u_orthogonality_error: number;
    v_orthogonality_error: number;
    condition_number: number | null;
    verified: boolean;
    numpy_cross_check: { available: boolean; max_singular_value_diff: number | null };
  };
}

export interface RootInfo {
  index: number;
  real: number;
  imag: number;
  is_real: boolean;
  label: string;
  residual: number;
}

export interface RootsResult {
  degree: number;
  monic_coefficients: number[];
  roots: RootInfo[];
  converged: boolean;
  iterations: number;
  convergence_history: Array<{ iteration: number; max_update: number; max_residual: number }>;
  max_residual: number;
  horner?: {
    x: number;
    p_x: number;
    dp_x: number;
    steps: Array<{ step: number; coeff: number; accumulator: number }>;
  };
}

export interface RegressionResult {
  degree: number;
  equation: string;
  coefficients_desc: number[];
  coefficients_asc: number[];
  metrics: {
    r_squared: number;
    adjusted_r_squared: number;
    rmse: number;
    mae: number;
    ss_res: number;
    ss_tot: number;
    normal_eq_residual: number;
  };
  normal_matrix_preview: number[][];
  normal_rhs: number[];
  points: Array<{ x: number; y: number; y_hat: number; residual: number }>;
  curve: Array<{ x: number; y_fit: number }>;
  horner: {
    x: number;
    p_x: number;
    dp_x: number;
    steps: Array<{ step: number; coeff: number; accumulator: number }>;
  };
  roots: RootsResult | null;
}

export interface VerificationCheck {
  id: string;
  category: string;
  name: string;
  status: 'passed' | 'failed';
  measured_error: number | null;
  tolerance: number;
  duration_ms: number;
  detail: string;
}

export interface VerificationSuiteResult {
  total: number;
  passed: number;
  failed: number;
  total_duration_ms: number;
  all_passed: boolean;
  checks: VerificationCheck[];
}
