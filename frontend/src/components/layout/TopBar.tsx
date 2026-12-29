import { Database, FolderOpen } from 'lucide-react';
import { SECTION_MAP } from '../../config/sections';
import { useValidationStore } from '../../store/useValidationStore';

export function TopBar() {
  const {
    activeSection,
    sections,
    localSyncAvailable,
    localActiveFile,
    localLastSyncedAt,
    openLocalFolder,
  } = useValidationStore();
  const config = SECTION_MAP[activeSection];
  const dataset = sections[activeSection];

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-800 bg-navy-950 px-5 py-3 shadow-xs transition-colors">
      <div className="min-w-0">
        <span className="inline-flex items-center rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
          {config.frameworkLabel}
        </span>
        <h1 className="mt-0.5 truncate text-lg font-extrabold tracking-tight text-slate-50">{config.title}</h1>
        <p className="max-w-4xl text-xs text-slate-400">{config.description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {dataset && (
          <div className="flex items-center gap-2 rounded-xl border border-navy-800 bg-navy-900 px-3 py-1.5 text-xs">
            <Database className="h-4 w-4 text-[var(--accent-text)]" />
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="max-w-[220px] truncate font-semibold text-slate-100">{dataset.fileName}</span>
                {localSyncAvailable && localActiveFile === dataset.fileName && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                    title={localLastSyncedAt ? `Última sincronización: ${localLastSyncedAt}` : 'Sincronización automática activa'}
                  >
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    Auto
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400">
                Hoja: <span className="font-medium text-slate-200">{dataset.sheetName}</span> · {dataset.rows.length} corridas
              </div>
            </div>
          </div>
        )}

        {localSyncAvailable && (
          <button
            type="button"
            onClick={() => void openLocalFolder()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-navy-700 bg-navy-900 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
            title="Abrir la carpeta local donde se guarda el Excel"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Carpeta Excel
          </button>
        )}
      </div>
    </header>
  );
}
