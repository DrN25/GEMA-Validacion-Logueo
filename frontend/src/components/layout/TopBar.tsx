import { Database, ShieldCheck } from 'lucide-react';
import { SECTION_MAP } from '../../config/sections';
import { useValidationStore } from '../../store/useValidationStore';

export function TopBar() {
  const { activeSection, sections } = useValidationStore();
  const config = SECTION_MAP[activeSection];
  const dataset = sections[activeSection];

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-800 bg-navy-950 px-5 py-3 shadow-xs transition-colors">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
            {config.frameworkLabel}
          </span>
          <span className="text-xs text-slate-400">·</span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            100% Frontend · Procesamiento local
          </span>
        </div>
        <h1 className="mt-0.5 truncate text-lg font-extrabold tracking-tight text-slate-50">{config.title}</h1>
        <p className="max-w-4xl text-xs text-slate-400">{config.description}</p>
      </div>

      {dataset && (
        <div className="flex items-center gap-2 rounded-xl border border-navy-800 bg-navy-900 px-3 py-1.5 text-xs">
          <Database className="h-4 w-4 text-[var(--accent-text)]" />
          <div className="leading-tight">
            <div className="max-w-[220px] truncate font-semibold text-slate-100">{dataset.fileName}</div>
            <div className="text-[11px] text-slate-400">
              Hoja: <span className="font-medium text-slate-200">{dataset.sheetName}</span> · {dataset.rows.length} corridas
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
