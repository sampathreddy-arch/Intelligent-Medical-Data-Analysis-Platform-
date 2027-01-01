import { useState } from 'react';
import { ArrowRight, BookOpen, Cpu, Database, PlayCircle, ShieldCheck } from 'lucide-react';
import {
  TEAM_MEMBERS,
  type DatasetAnalysis,
  type DatasetObject,
  type HealthInfo,
  type SectionId,
} from '../../types/mediatrix';
import { MetricReadout, Panel, SegmentedTabs } from '../ui/ScientificPrimitives';

// Exactly 10 LAE official syllabus slots — titles intentionally kept neutral until the user supplies their exact official syllabus text.
const SYLLABUS_SLOTS: Array<{
  num: string;
  sectionId: SectionId;
  sectionLabel: string;
  evidence: string;
  fileRef: string;
}> = [
  { num: 'Module 01', sectionId: 'data', sectionLabel: '01 · Medical Data', evidence: 'Feature vectorization, matrix representation (60×7), Z-score & Min-Max scaling.', fileRef: 'backend/math_engine/dataset.py' },
  { num: 'Module 02', sectionId: 'vectors', sectionLabel: '02 · Vector Lab', evidence: 'Vector addition, subtraction, scalar scaling, norms, unit vectors, dot & cross products.', fileRef: 'backend/math_engine/vectors.py' },
  { num: 'Module 03', sectionId: 'vectors', sectionLabel: '02 · Vector Lab', evidence: 'Angles, orthogonality, projections, orthogonal components, RREF rank linear independence.', fileRef: 'backend/math_engine/vectors.py' },
  { num: 'Module 04', sectionId: 'matrices', sectionLabel: '03 · Matrix & Solver', evidence: 'Matrix addition, subtraction, multiplication, transpose, identity, trace, determinant.', fileRef: 'backend/math_engine/matrices_solver.py' },
  { num: 'Module 05', sectionId: 'matrices', sectionLabel: '03 · Matrix & Solver', evidence: 'Gauss-Jordan inverse, matrix rank/nullity, symmetry & orthogonality checks.', fileRef: 'backend/math_engine/primitives.py' },
  { num: 'Module 06', sectionId: 'matrices', sectionLabel: '03 · Matrix & Solver', evidence: 'Manual Gaussian elimination, Gauss-Jordan RREF, Doolittle LU, Rouché–Capelli theorem.', fileRef: 'backend/math_engine/matrices_solver.py' },
  { num: 'Module 07', sectionId: 'transforms', sectionLabel: '04 · Transformations', evidence: '2D/3D rotations, scaling, reflections, shearing, composition & determinant scaling.', fileRef: 'backend/math_engine/transformations.py' },
  { num: 'Module 08', sectionId: 'eigen_svd', sectionLabel: '05 · Eigen & SVD', evidence: 'Characteristic polynomial (Faddeev–LeVerrier), Jacobi rotations, diagonalization.', fileRef: 'backend/math_engine/eigen_svd.py' },
  { num: 'Module 09', sectionId: 'eigen_svd', sectionLabel: '05 · Eigen & SVD', evidence: 'Manual thin SVD (A = UΣVᵀ), low-rank approximation, compression & cumulative energy.', fileRef: 'backend/math_engine/eigen_svd.py' },
  { num: 'Module 10', sectionId: 'modelling', sectionLabel: '06 · Modelling & Tests', evidence: 'Vandermonde normal equations, Horner evaluation, Aberth–Ehrlich roots & live test suite.', fileRef: 'backend/math_engine/modelling.py' },
];

export function CommandCentre({
  dataset,
  analysis,
  health,
  onNavigate,
}: {
  dataset: DatasetObject | null;
  analysis: DatasetAnalysis | null;
  health: HealthInfo | null;
  onNavigate: (id: SectionId) => void;
}) {
  const [view, setView] = useState<'overview' | 'syllabus'>('overview');

  return (
    <div className="space-y-8">
      {/* Hero / Editorial Introduction */}
      <div className="flex flex-col gap-6 border-b border-[#1E2B40] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono text-cyan-400">MEDIATRIX</span>
            <span aria-hidden="true">·</span>
            <span>Intelligent Medical Data Analysis Platform</span>
            <span aria-hidden="true">·</span>
            <span>Educational Linear Algebra Workbench</span>
          </div>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl [text-wrap:balance]">
            Transforming medical data into mathematical intelligence
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-[15px]">
            An integrated Linear Algebra Engineering computation platform built for interactive exploration,
            manual algorithm execution, step-by-step verification, and 2D/3D geometric insight over multivariate
            medical feature matrices. This platform is strictly educational and mathematical — not a medical diagnostic tool.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('data')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
            >
              <PlayCircle className="h-4 w-4" />
              Start Presentation Flow
            </button>
            <SegmentedTabs
              value={view}
              onChange={setView}
              options={[
                { value: 'overview', label: 'Command Overview' },
                { value: 'syllabus', label: 'Syllabus Mapping (10 Modules)' },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-8 gap-y-4 border-t border-[#1E2B40] pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <MetricReadout
            label="Cohort Matrix"
            value={analysis ? `${analysis.dimensions.rows} × ${analysis.dimensions.cols}` : '60 × 7'}
            tone="cyan"
            subtext="Patients × Features"
          />
          <MetricReadout
            label="Python Runtime"
            value={health ? health.python_version : '3.11'}
            tone="emerald"
            subtext="Manual IEEE-754 engine"
          />
          <MetricReadout
            label="Sections"
            value="6"
            subtext="Sequential flow"
          />
          <MetricReadout
            label="Verification Checks"
            value="14"
            subtext="Live residual suite"
          />
        </div>
      </div>

      {view === 'overview' ? (
        <>
          {/* Problem Statement, Objective & Computation Pipeline */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Panel title="Problem Statement" subtitle="Why linear algebra matters for medical datasets">
              <p className="text-sm leading-relaxed text-slate-300">
                Medical datasets contain dense numerical patient records spanning multiple correlated biomarkers.
                Analysing these measurements manually obscures multi-feature relationships, low-rank structure,
                and numerical dependencies across cohorts.
              </p>
            </Panel>

            <Panel title="Project Objective" subtitle="Core engineering goals">
              <p className="text-sm leading-relaxed text-slate-300">
                Represent patient cohorts rigorously as vectors and matrices, implement core Linear Algebra
                algorithms from scratch in Python, verify numerical accuracy via residuals, and expose every
                derivation through interactive 2D/3D visualizations.
              </p>
            </Panel>

            <Panel title="Mathematical Engine Pipeline" subtitle="End-to-end execution architecture">
              <div className="space-y-3 text-xs text-slate-300">
                <div className="flex items-start gap-2.5">
                  <Database className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                  <div>
                    <div className="font-medium text-slate-100">React Frontend & Live State</div>
                    <div className="text-slate-400">Shared dataset matrix, SVG/Three.js scenes, Recharts</div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                  <div>
                    <div className="font-medium text-slate-100">API Bridge → Python 3.11 Engine</div>
                    <div className="text-slate-400">Manual Gauss, Doolittle LU, Jacobi, SVD, Horner, Aberth–Ehrlich</div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <div className="font-medium text-slate-100">Independent Residual Verification</div>
                    <div className="text-slate-400">Live ‖Ax−b‖, ‖A−UΣVᵀ‖, ‖PᵀP−I‖ &amp; standalone FastAPI/Pytest</div>
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          {/* Active Dataset Summary Strip */}
          {dataset && analysis && (
            <Panel
              title="Active Demonstration Cohort"
              subtitle={`${dataset.name} · Missing values: ${analysis.total_missing} · Normalization: ${analysis.normalization}`}
              right={
                <button
                  type="button"
                  onClick={() => onNavigate('data')}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                >
                  Open Data Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              }
            >
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
                {analysis.statistics.map((st) => (
                  <div key={st.feature} className="border-t border-[#1E2B40] pt-3">
                    <div className="truncate text-xs text-slate-400">{st.feature.replace(/_/g, ' ')}</div>
                    <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-100">
                      {st.mean.toFixed(1)}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-slate-500">
                      σ = {st.std.toFixed(1)}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {/* Six Team Member Contribution Cards */}
          <div>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-semibold text-slate-100">Core Workspace Sequence</h2>
              <span className="text-xs text-slate-400">Select any section to launch its workspace</span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {TEAM_MEMBERS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onNavigate(m.id)}
                  className="group flex h-full cursor-pointer flex-col justify-between rounded-xl border border-[#1E2B40] bg-[#0D1420] p-5 text-left transition-colors hover:border-cyan-500/50 hover:bg-[#111B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="font-mono text-cyan-400">Section {m.code}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-cyan-300" />
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-100 group-hover:text-white">
                      {m.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{m.summary}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[#1A2538] pt-3 text-[11px] font-mono text-slate-400">
                    {m.algorithms.slice(0, 3).map((alg, idx) => (
                      <span key={alg}>
                        {idx > 0 && <span className="mr-2 text-slate-600">·</span>}
                        {alg}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <Panel
          title="Ten-Module LAE Syllabus Coverage Matrix"
          subtitle="Genuine implementation evidence mapped to each module slot. Official course module titles can be finalized directly once your official syllabus list is provided."
          right={
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
              10 / 10 slots backed by real code
            </span>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2B40] text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Module Slot</th>
                  <th className="py-2.5 pr-4 font-medium">Mapped Workspace</th>
                  <th className="py-2.5 pr-4 font-medium">Implemented Mathematical Evidence</th>
                  <th className="py-2.5 font-medium">Source Module</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172133]">
                {SYLLABUS_SLOTS.map((slot) => (
                  <tr key={slot.num} className="hover:bg-[#111A29]">
                    <td className="py-3 pr-4 font-mono text-cyan-300 whitespace-nowrap">{slot.num}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onNavigate(slot.sectionId)}
                        className="cursor-pointer font-medium text-slate-200 underline decoration-slate-600 underline-offset-4 hover:text-cyan-300"
                      >
                        {slot.sectionLabel}
                      </button>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">{slot.evidence}</td>
                    <td className="py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">{slot.fileRef}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 rounded-lg border border-[#1E2B40] bg-[#090F1A] px-4 py-3 text-xs text-slate-400">
            Note: In compliance with academic integrity standards, official university syllabus module titles are not invented here.
            Every slot above points directly to live Python code executing in this workspace.
          </div>
        </Panel>
      )}
    </div>
  );
}
