import { useEffect, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileCode2, X } from 'lucide-react';
import { downloadChartPng, downloadChartSvg } from '../../utils/chartExport';

interface ChartModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  darkMode: boolean;
  exportRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

export function ChartModal({ open, onClose, title, subtitle, darkMode, exportRef, children }: ChartModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`flex max-h-[94vh] w-full max-w-[1380px] flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          darkMode ? 'border-[#16303D] bg-[#08121A]' : 'border-[#D3E4E1] bg-white'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <header
          className={`flex flex-wrap items-center justify-between gap-3 border-0 px-5 py-3.5 ${
            darkMode ? 'bg-[#081B24]' : 'bg-[#0B313B]'
          }`}
        >
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold tracking-tight text-white">{title}</h2>
            {subtitle && <p className="truncate text-xs text-white/75">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportRef.current && void downloadChartPng(exportRef.current, title, darkMode)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-teal-300"
              title="Descargar PNG de alta resolución"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => exportRef.current && downloadChartSvg(exportRef.current, title, darkMode)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-teal-300"
              title="Descargar vector SVG"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition hover:bg-rose-500/80 focus:outline-none focus:ring-2 focus:ring-teal-300"
              aria-label="Cerrar gráfico ampliado"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}
