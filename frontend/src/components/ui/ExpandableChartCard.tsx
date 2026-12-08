import { useRef, useState, type ReactNode } from 'react';
import { Maximize2, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useValidationStore } from '../../store/useValidationStore';
import { ChartDetailPanel } from './ChartDetailPanel';
import { ChartModal } from './ChartModal';

interface ExpandableChartCardProps {
  title: string;
  subtitle?: string;
  darkMode: boolean;
  headerRight?: ReactNode;
  detailPanel?: ReactNode;
  children: (isModal: boolean) => ReactNode;
}

export function ExpandableChartCard({
  title,
  subtitle,
  darkMode,
  headerRight,
  detailPanel,
  children,
}: ExpandableChartCardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [showInlineDetails, setShowInlineDetails] = useState(true);
  const modalExportRef = useRef<HTMLDivElement>(null);
  const activeDataset = useValidationStore((s) => s.sections[s.activeSection]);

  const resolvedDetailPanel = detailPanel ?? <ChartDetailPanel dataset={activeDataset} />;

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-navy-800 bg-navy-950 shadow-sm transition-colors">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-800 bg-navy-900/75 px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-100">{title}</h3>
            {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {headerRight}
            {activeDataset && (
              <button
                type="button"
                onClick={() => setShowInlineDetails((v) => !v)}
                aria-label={showInlineDetails ? 'Ocultar panel de detalle' : 'Mostrar panel de detalle'}
                title={showInlineDetails ? 'Ocultar panel de detalle' : 'Mostrar panel de detalle'}
                className="grid h-8 w-8 place-items-center rounded-lg border border-navy-800 bg-navy-950 text-slate-200 shadow-sm transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                {showInlineDetails ? (
                  <PanelRightClose size={15} aria-hidden="true" />
                ) : (
                  <PanelRightOpen size={15} aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              aria-label={`Ampliar ${title} en pantalla completa`}
              title="Ver en pantalla completa"
              className="grid h-8 w-8 place-items-center rounded-lg border border-navy-800 bg-navy-950 text-slate-200 shadow-sm transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <Maximize2 size={15} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex flex-col overflow-hidden lg:h-[470px] lg:flex-row">
          <div className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden p-3 sm:p-4">
            {children(false)}
          </div>

          {activeDataset && showInlineDetails && (
            <aside className="h-[320px] w-full shrink-0 overflow-hidden border-t border-navy-800 bg-navy-950 lg:h-full lg:w-[330px] lg:border-l lg:border-t-0 xl:w-[360px]">
              {resolvedDetailPanel}
            </aside>
          )}
        </div>
      </section>

      <ChartModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={title}
        subtitle={subtitle}
        darkMode={darkMode}
        exportRef={modalExportRef}
        detailPanel={resolvedDetailPanel}
      >
        {children(true)}
      </ChartModal>
    </>
  );
}
