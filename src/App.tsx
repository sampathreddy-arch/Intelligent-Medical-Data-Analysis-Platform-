import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid,
  Home,
  Menu,
  Sigma,
  TrendingUp,
  X,
} from 'lucide-react';
import { mediatrixApi } from './lib/api';
import {
  TEAM_MEMBERS,
  type DatasetAnalysis,
  type DatasetObject,
  type HealthInfo,
  type SectionId,
} from './types/mediatrix';
import { CommandCentre } from './components/sections/CommandCentre';
import { MedicalDataSection } from './components/sections/MedicalDataSection';
import { VectorLabSection } from './components/sections/VectorLabSection';
import { MatrixSolverSection } from './components/sections/MatrixSolverSection';
import { TransformStudioSection } from './components/sections/TransformStudioSection';
import { EigenSvdSection } from './components/sections/EigenSvdSection';
import { ModellingVerificationSection } from './components/sections/ModellingVerificationSection';

const NAV_ORDER: SectionId[] = [
  'command',
  'data',
  'vectors',
  'matrices',
  'transforms',
  'eigen_svd',
  'modelling',
];

const NAV_ICONS: Record<SectionId, React.ComponentType<{ className?: string }>> = {
  command: Home,
  data: Activity,
  vectors: Compass,
  matrices: Grid,
  transforms: Box,
  eigen_svd: Sigma,
  modelling: TrendingUp,
};

export default function App() {
  const [active, setActive] = useState<SectionId>('command');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shared global dataset & health state
  const [dataset, setDataset] = useState<DatasetObject | null>(null);
  const [analysis, setAnalysis] = useState<DatasetAnalysis | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([mediatrixApi.getDefaultDataset('zscore', 'mean', 0), mediatrixApi.health()])
      .then(([dsRes, hRes]) => {
        if (!cancelled) {
          setDataset(dsRes.dataset);
          setAnalysis(dsRes.analysis);
          setHealth(hRes);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setBootError(err instanceof Error ? err.message : 'Unable to connect to Python mathematical engine.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const navigate = (id: SectionId) => {
    setActive(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentIdx = NAV_ORDER.indexOf(active);
  const prevId = currentIdx > 0 ? NAV_ORDER[currentIdx - 1] : null;
  const nextId = currentIdx < NAV_ORDER.length - 1 ? NAV_ORDER[currentIdx + 1] : null;

  const activeMeta = TEAM_MEMBERS.find((m) => m.id === active);

  const SidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-[#1E2B40] px-5 py-4">
        <button
          type="button"
          onClick={() => navigate('command')}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 font-mono text-sm font-bold text-cyan-300">
            M
          </span>
          <div>
            <div className="text-sm font-bold tracking-wide text-slate-50">MEDIATRIX</div>
            <div className="text-[10px] text-slate-400">Medical Linear Algebra</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="cursor-pointer rounded p-1 text-slate-400 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation: EXACTLY Command Centre + 6 Member Sections */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
        <button
          type="button"
          onClick={() => navigate('command')}
          className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
            active === 'command'
              ? 'bg-[#132033] text-cyan-300'
              : 'text-slate-400 hover:bg-[#101A2A] hover:text-slate-100'
          }`}
        >
          <Home className="h-4 w-4 shrink-0" />
          <span>Command Centre</span>
        </button>

        <div className="px-3 pb-1 pt-4 text-[11px] font-medium text-slate-500">
          Sections
        </div>

        {TEAM_MEMBERS.map((member) => {
          const Icon = NAV_ICONS[member.id];
          const isSelected = active === member.id;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => navigate(member.id)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                isSelected
                  ? 'bg-[#132033] text-cyan-300'
                  : 'text-slate-400 hover:bg-[#101A2A] hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-xs font-medium">
                <span className="mr-1.5 font-mono text-[11px] opacity-75">{member.code}</span>
                {member.shortTitle}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Presentation Flow Stepper */}
      <div className="border-t border-[#1E2B40] p-3">
        <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-slate-400">
          <span>Presentation Flow</span>
          <span className="font-mono">{currentIdx + 1} / {NAV_ORDER.length}</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!prevId}
            onClick={() => prevId && navigate(prevId)}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-md border border-[#1E2B40] bg-[#0A111D] py-1.5 text-xs text-slate-300 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <button
            type="button"
            disabled={!nextId}
            onClick={() => nextId && navigate(nextId)}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-md border border-[#1E2B40] bg-[#0A111D] py-1.5 text-xs text-slate-300 hover:text-cyan-200 disabled:cursor-not-allowed disabled:opacity-35"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#070B12] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-[#1E2B40] bg-[#0A101A] lg:sticky lg:top-0 lg:block lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="absolute inset-0 bg-black/70"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative h-full w-[264px] border-r border-[#1E2B40] bg-[#0A101A]"
            >
              {SidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean 3-zone Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#1E2B40] bg-[#070B12]/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="cursor-pointer rounded p-1.5 text-slate-300 hover:bg-[#132033] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm font-medium text-slate-200 whitespace-nowrap">
              {activeMeta ? `${activeMeta.code}. ${activeMeta.title}` : 'Command Centre'}
            </div>
          </div>

          <div className="hidden items-center gap-5 text-xs text-slate-400 md:flex">
            <span className="whitespace-nowrap">
              Dataset: {analysis ? `${analysis.dimensions.rows}×${analysis.dimensions.cols}` : 'Loading…'}
            </span>
            <span className="whitespace-nowrap font-mono text-slate-300">
              {health ? `Python ${health.python_version}` : 'Python Engine'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('modelling')}
            className="cursor-pointer rounded-md border border-[#1E2B40] bg-[#0D1420] px-3 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 whitespace-nowrap shrink-0"
          >
            Verification Centre
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {bootError && (
            <div className="mb-6 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              Backend initialization error: {bootError}
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {active === 'command' && (
                <CommandCentre
                  dataset={dataset}
                  analysis={analysis}
                  health={health}
                  onNavigate={navigate}
                />
              )}
              {active === 'data' && (
                <MedicalDataSection
                  dataset={dataset}
                  analysis={analysis}
                  onDatasetChange={(ds, an) => {
                    setDataset(ds);
                    setAnalysis(an);
                  }}
                />
              )}
              {active === 'vectors' && <VectorLabSection />}
              {active === 'matrices' && <MatrixSolverSection />}
              {active === 'transforms' && <TransformStudioSection />}
              {active === 'eigen_svd' && <EigenSvdSection analysis={analysis} />}
              {active === 'modelling' && <ModellingVerificationSection analysis={analysis} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
