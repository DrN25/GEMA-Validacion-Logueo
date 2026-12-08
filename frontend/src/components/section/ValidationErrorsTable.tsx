import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Search, XCircle } from 'lucide-react';
import { SECTION_MAP } from '../../config/sections';
import { useValidationStore } from '../../store/useValidationStore';
import type { SectionDataset, ValidationSeverity } from '../../types/validation';
import { exportIssuesToExcel } from '../../utils/chartExport';

interface ValidationErrorsTableProps {
  dataset: SectionDataset;
}

type FilterMode = 'anomalies' | 'all' | ValidationSeverity;

export function ValidationErrorsTable({ dataset }: ValidationErrorsTableProps) {
  const { highlightedRowId, selectedRowId, setHighlightedRowId, setSelectedRowId } = useValidationStore();
  const [filterMode, setFilterMode] = useState<FilterMode>('anomalies');
  const [search, setSearch] = useState('');

  const sectionTitle = SECTION_MAP[dataset.sectionId].title;

  const counts = useMemo(() => {
    let ok = 0;
    let warning = 0;
    let error = 0;
    for (const issue of dataset.issues) {
      if (issue.severity === 'ok') ok += 1;
      else if (issue.severity === 'warning') warning += 1;
      else error += 1;
    }
    return { total: dataset.issues.length, ok, warning, error, anomalies: warning + error };
  }, [dataset.issues]);

  const effectiveFilter = filterMode === 'anomalies' && counts.anomalies === 0 ? 'all' : filterMode;

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.issues.filter((issue) => {
      if (effectiveFilter === 'anomalies' && issue.severity === 'ok') return false;
      if ((effectiveFilter === 'error' || effectiveFilter === 'warning' || effectiveFilter === 'ok') && issue.severity !== effectiveFilter) {
        return false;
      }
      if (!q) return true;
      return (
        issue.sondaje.toLowerCase().includes(q) ||
        issue.corrida.toLowerCase().includes(q) ||
        issue.litologia.toLowerCase().includes(q) ||
        issue.code.toLowerCase().includes(q) ||
        issue.summary.toLowerCase().includes(q) ||
        issue.detail.toLowerCase().includes(q)
      );
    });
  }, [dataset.issues, effectiveFilter, search]);

  return (
    <section className="space-y-3 rounded-2xl border border-navy-800 bg-navy-950 p-4 shadow-sm">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-navy-800 bg-navy-900/70 px-3.5 py-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Corridas válidas</div>
          <div className="mt-0.5 font-mono text-xl font-extrabold text-slate-50">{counts.total}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            Conformes (OK)
          </div>
          <div className="mt-0.5 font-mono text-xl font-extrabold text-emerald-700 dark:text-emerald-300">{counts.ok}</div>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            Advertencias
          </div>
          <div className="mt-0.5 font-mono text-xl font-extrabold text-amber-700 dark:text-amber-300">{counts.warning}</div>
        </div>
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
            Fuera de banda / Error
          </div>
          <div className="mt-0.5 font-mono text-xl font-extrabold text-rose-700 dark:text-rose-300">{counts.error}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'anomalies' as const, label: `Anomalías (${counts.anomalies})` },
            { id: 'all' as const, label: `Todas (${counts.total})` },
            { id: 'error' as const, label: `Errores (${counts.error})` },
            { id: 'warning' as const, label: `Advertencias (${counts.warning})` },
            { id: 'ok' as const, label: `OK (${counts.ok})` },
          ].map((pill) => {
            const active = effectiveFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterMode(pill.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'border border-navy-800 bg-navy-900 text-slate-300 hover:border-navy-600'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar sondaje, corrida, litología…"
              className="w-56 rounded-lg border border-navy-800 bg-navy-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-400 focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => exportIssuesToExcel(sectionTitle, filteredIssues)}
            disabled={filteredIssues.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:border-[var(--accent)] hover:text-[var(--accent-text)] disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar Tabla (.xlsx)
          </button>
        </div>
      </div>

      <div className="max-h-[380px] overflow-auto rounded-xl border border-navy-800">
        <table className="min-w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-navy-900 text-[11px] font-bold uppercase tracking-wider text-slate-300">
            <tr className="border-b border-navy-800">
              <th className="px-3 py-2.5">Estado</th>
              <th className="px-3 py-2.5">Fila</th>
              <th className="px-3 py-2.5">Sondaje</th>
              <th className="px-3 py-2.5">Corrida</th>
              <th className="px-3 py-2.5">Prof. (m)</th>
              <th className="px-3 py-2.5">Litología</th>
              <th className="px-3 py-2.5">Medido</th>
              <th className="px-3 py-2.5">Esperado / Norma</th>
              <th className="px-3 py-2.5">Delta</th>
              <th className="px-3 py-2.5">Diagnóstico</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-800/70">
            {filteredIssues.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-xs text-slate-400">
                  No existen registros que coincidan con el filtro seleccionado.
                </td>
              </tr>
            ) : (
              filteredIssues.map((issue) => {
                const isActiveRow = highlightedRowId === issue.rowId || selectedRowId === issue.rowId;
                return (
                  <tr
                    key={`${issue.rowId}-${issue.code}`}
                    onMouseEnter={() => setHighlightedRowId(issue.rowId)}
                    onMouseLeave={() => setHighlightedRowId(null)}
                    onClick={() => setSelectedRowId(selectedRowId === issue.rowId ? null : issue.rowId)}
                    className={`cursor-pointer transition-colors ${
                      isActiveRow
                        ? 'bg-[var(--row-active-bg)] text-[var(--row-active-text)]'
                        : 'hover:bg-navy-850/70'
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-2">
                      {issue.severity === 'ok' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> OK
                        </span>
                      ) : issue.severity === 'warning' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" /> Alerta
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          <XCircle className="h-3 w-3" /> Error
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-400">#{issue.excelRow}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-semibold">{issue.sondaje}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono">{issue.corrida}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-400">{issue.profundidad}</td>
                    <td className="max-w-[140px] truncate px-3 py-2 text-slate-300">{issue.litologia}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold">{issue.measuredLabel}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-300">{issue.expectedLabel}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono font-bold">{issue.deltaLabel}</td>
                    <td className="min-w-[260px] px-3 py-2">
                      <div className="font-semibold">{issue.summary}</div>
                      <div className="text-[11px] text-slate-400">{issue.detail}</div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
