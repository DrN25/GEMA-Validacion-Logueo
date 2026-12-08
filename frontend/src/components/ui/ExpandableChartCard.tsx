import { useRef, useState, type ReactNode } from 'react';
import { Download, FileCode2, Maximize2 } from 'lucide-react';
import { downloadChartPng, downloadChartSvg } from '../../utils/chartExport';
import { ChartModal } from './ChartModal';

interface ExpandableChartCardProps {
  title: string;
  subtitle?: string;
  darkMode: boolean;
  headerRight?: ReactNode;
  children: (isModal: boolean) => ReactNode;
}

export function ExpandableChartCard({
  title,
  subtitle,
  darkMode,
  headerRight,
  children,
}: ExpandableChartCardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const inlineExportRef = useRef<HTMLDivElement>(null);
  const modalExportRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-navy-800 bg-navy-950 shadow-sm transition-colors">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-800 bg-navy-900/75 px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-100">{title}</h3>
            {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {headerRight}
            <button
              type="button"
              onClick={() => inlineExportRef.current && void downloadChartPng(inlineExportRef.current, title, darkMode)}
              className="inline-flex items-center gap-1 rounded-lg border border-navy-800 bg-navy-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-navy-500 hover:text-[var(--accent-text)]"
              title="Exportar gráfico como PNG"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => inlineExportRef.current && downloadChartSvg(inlineExportRef.current, title, darkMode)}
              className="inline-flex items-center gap-1 rounded-lg border border-navy-800 bg-navy-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-navy-500 hover:text-[var(--accent-text)]"
              title="Exportar gráfico como SVG"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[var(--accent-hover)]"
              title="Ampliar gráfico"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Ampliar
            </button>
          </div>
        </header>

        <div ref={inlineExportRef} className="p-3 sm:p-4">
          {children(false)}
        </div>
      </section>

      <ChartModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={title}
        subtitle={subtitle}
        darkMode={darkMode}
        exportRef={modalExportRef}
      >
        <div ref={modalExportRef}>{children(true)}</div>
      </ChartModal>
    </>
  );
}
