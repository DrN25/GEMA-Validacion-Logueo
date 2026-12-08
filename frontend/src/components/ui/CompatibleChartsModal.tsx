import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckSquare, FileSpreadsheet, Layers, Square, X } from 'lucide-react';
import { SECTION_MAP } from '../../config/sections';
import { useValidationStore } from '../../store/useValidationStore';
import type { SectionId } from '../../types/validation';

export function CompatibleChartsModal() {
  const { pendingCompatiblePrompt, darkMode, applyCompatibleSections, dismissCompatiblePrompt } =
    useValidationStore();

  const [selectedIds, setSelectedIds] = useState<SectionId[]>([]);

  useEffect(() => {
    if (!pendingCompatiblePrompt) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(pendingCompatiblePrompt.matches.map((m) => m.sectionId));
  }, [pendingCompatiblePrompt]);

  useEffect(() => {
    if (!pendingCompatiblePrompt) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        dismissCompatiblePrompt();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingCompatiblePrompt, dismissCompatiblePrompt]);

  const grouped = useMemo(() => {
    if (!pendingCompatiblePrompt) return { bieniawski89: [], bartonQ: [] };
    return {
      bieniawski89: pendingCompatiblePrompt.matches.filter(
        (m) => SECTION_MAP[m.sectionId].framework === 'bieniawski89',
      ),
      bartonQ: pendingCompatiblePrompt.matches.filter(
        (m) => SECTION_MAP[m.sectionId].framework === 'bartonQ',
      ),
    };
  }, [pendingCompatiblePrompt]);

  if (!pendingCompatiblePrompt || typeof document === 'undefined') return null;

  const { workbook, matches } = pendingCompatiblePrompt;
  const allSelected = selectedIds.length === matches.length;

  const toggleId = (id: SectionId) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : matches.map((m) => m.sectionId));
  };

  const renderGroup = (title: string, items: typeof matches) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-text)]">
          {title}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((item) => {
            const cfg = SECTION_MAP[item.sectionId];
            const checked = selectedIds.includes(item.sectionId);
            return (
              <label
                key={item.sectionId}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all ${
                  checked
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-navy-800 bg-navy-900/60 hover:border-navy-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleId(item.sectionId)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-navy-700 accent-[#047857]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="truncate text-xs font-bold text-slate-100">{cfg.shortLabel}</span>
                    <span className="rounded-md bg-black/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300 dark:bg-white/10">
                      {item.validRowsCount} corr.
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    {!cfg.hasChart && (
                      <span className="rounded bg-slate-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                        Solo tabla
                      </span>
                    )}
                    <span
                      className={`font-semibold ${
                        item.anomaliesCount > 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {item.anomaliesCount > 0 ? `${item.anomaliesCount} anomalías` : '100% conforme'}
                    </span>
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={dismissCompatiblePrompt}
      role="dialog"
      aria-modal="true"
      aria-label="Se detectaron columnas compatibles para otros gráficos"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[85vh] w-[94vw] max-w-2xl flex-col overflow-hidden rounded-2xl border-0 shadow-2xl ${
          darkMode ? 'bg-[#08121A]' : 'bg-white'
        }`}
      >
        <header
          className={`flex items-start justify-between gap-3 border-0 px-5 py-4 ${
            darkMode ? 'bg-[#081B24]' : 'bg-[#0B313B]'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-teal-200">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-white">
                ¿Cargar también estos gráficos?
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/80">
                <FileSpreadsheet className="h-3.5 w-3.5 text-teal-300" />
                <span className="truncate">{workbook.fileName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissCompatiblePrompt}
            aria-label="Cerrar ventana"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-0 bg-white/10 text-white transition hover:bg-rose-600"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="border-b border-navy-800 bg-navy-900/50 px-5 py-3 text-xs leading-relaxed text-slate-300">
          El archivo <strong className="text-slate-100">{workbook.fileName}</strong> ya quedó cargado en esta sección, pero
          también contiene datos válidos para otros <strong className="text-slate-100">{matches.length}</strong>{' '}
          gráficos del menú lateral. Marca los que quieras cargar ahora para evitar subir el archivo en cada sección, o
          elige «No, solo esta sección».
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-navy-800 bg-navy-900/70 px-5 py-2.5 text-xs">
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-800 bg-navy-950 px-2.5 py-1.5 font-semibold text-slate-200 transition hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
          >
            {allSelected ? <CheckSquare className="h-3.5 w-3.5 text-[var(--accent-text)]" /> : <Square className="h-3.5 w-3.5" />}
            {allSelected ? 'Deseleccionar todos' : 'Seleccionar todos'}
          </button>
          <span className="font-mono text-[11px] font-semibold text-slate-400">
            {selectedIds.length} de {matches.length} seleccionados
          </span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {renderGroup("BIENIAWSKI '89", grouped.bieniawski89)}
          {renderGroup('Q DE BARTON', grouped.bartonQ)}
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-navy-800 bg-navy-900/70 px-5 py-3.5">
          <button
            type="button"
            onClick={dismissCompatiblePrompt}
            className="rounded-xl border border-navy-800 bg-navy-950 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-navy-600"
          >
            No, solo esta sección
          </button>
          <button
            type="button"
            onClick={() => applyCompatibleSections(selectedIds)}
            disabled={selectedIds.length === 0}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-45"
          >
            Cargar seleccionados ({selectedIds.length})
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
