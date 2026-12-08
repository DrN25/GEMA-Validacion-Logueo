import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileCode2, PanelRightClose, PanelRightOpen, X } from 'lucide-react';
import { downloadChartPng, downloadChartSvg } from '../../utils/chartExport';

interface ChartModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  darkMode: boolean;
  exportRef: RefObject<HTMLDivElement | null>;
  detailPanel?: ReactNode;
  children: ReactNode;
}

export function ChartModal({
  open,
  onClose,
  title,
  subtitle,
  darkMode,
  exportRef,
  detailPanel,
  children,
}: ChartModalProps) {
  const [showDetails, setShowDetails] = useState(true);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`flex max-h-[94vh] w-[96vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border-0 shadow-2xl ring-1 ${
          darkMode ? 'bg-[#08121A] ring-white/10' : 'bg-white ring-black/20'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <header
          className={`flex shrink-0 flex-wrap items-center justify-between gap-3 border-0 px-5 py-3.5 ${
            darkMode ? 'bg-[#081B24]' : 'bg-[#0B313B]'
          }`}
        >
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold tracking-tight text-white">{title}</h2>
            {subtitle && <p className="truncate text-xs text-white/75">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2">
            {detailPanel && (
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border-0 bg-white/15 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-teal-300"
                title={showDetails ? 'Ocultar panel de detalles' : 'Mostrar panel de detalles'}
              >
                {showDetails ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
                <span>Detalles</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => exportRef.current && void downloadChartPng(exportRef.current, title, darkMode)}
              className="inline-flex items-center gap-1.5 rounded-lg border-0 bg-white/15 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-teal-300"
              title="Descargar PNG de alta resolución"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => exportRef.current && downloadChartSvg(exportRef.current, title, darkMode)}
              className="inline-flex items-center gap-1.5 rounded-lg border-0 bg-white/15 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-teal-300"
              title="Descargar vector SVG"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-white/10 text-white transition hover:bg-rose-600 focus:outline-none focus:ring-2 focus:ring-teal-300"
              aria-label="Cerrar gráfico ampliado"
              title="Cerrar (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          <div ref={exportRef} className="min-h-0 flex-1 overflow-auto p-4 sm:p-5">
            {children}
          </div>

          {detailPanel && showDetails && (
            <aside className="max-h-[38vh] w-full shrink-0 overflow-y-auto border-t border-navy-800 bg-navy-950 lg:max-h-none lg:w-[370px] lg:border-l lg:border-t-0 xl:w-[400px]">
              {detailPanel}
            </aside>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
