import { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MousePointerClick,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useValidationStore } from '../../store/useValidationStore';
import type { NormalizedRow, SectionDataset, SectionId, ValidationIssue } from '../../types/validation';

interface ChartDetailPanelProps {
  dataset?: SectionDataset;
}

function formatNum(val: number | null, suffix = '', digits = 2): string | null {
  if (val === null || !Number.isFinite(val)) return null;
  const formatted = Number.isInteger(val) ? String(val) : val.toFixed(digits);
  return `${formatted}${suffix}`;
}

function buildMetrics(row: NormalizedRow, sectionId: SectionId): { label: string; value: string }[] {
  const common: [string, string | null][] = [
    [
      'Profundidad',
      row.desde !== null && row.hasta !== null
        ? `${row.desde.toFixed(2)} – ${row.hasta.toFixed(2)} m`
        : row.hasta !== null
          ? `${row.hasta.toFixed(2)} m`
          : null,
    ],
    ['Litología', row.litologia || null],
    ['Recuperación', formatNum(row.recPct, '%', 1)],
  ];

  const bySection: Record<SectionId, [string, string | null][]> = {
    'b89-rqd-abaco': [
      ['RQD (%)', formatNum(row.rqdPct, '%', 1)],
      ['RQD (Valor RMR)', formatNum(row.rqdRating89, ' pts', 1)],
      ["RMR'76", formatNum(row.rmr76, '', 1)],
      ["RMR'89", formatNum(row.rmr89, '', 1)],
    ],
    'b89-resistencia-abaco': [
      [
        'UCS / Clase',
        row.ucsMpa !== null
          ? `${row.ucsMpa.toFixed(1)} MPa${row.resistenciaCode ? ` (${row.resistenciaCode})` : ''}`
          : row.resistenciaCode,
      ],
      ['Res. (Valor RMR)', formatNum(row.resRating89, ' pts', 1)],
      ["RMR'76", formatNum(row.rmr76, '', 1)],
      ["RMR'89", formatNum(row.rmr89, '', 1)],
    ],
    'b89-rqd-espaciamiento': [
      ['RQD (%)', formatNum(row.rqdPct, '%', 1)],
      [
        'Espaciamiento',
        row.spacingMm !== null
          ? `${row.spacingMm.toFixed(1)} mm${row.spacingCode ? ` (${row.spacingCode})` : ''}`
          : row.spacingCode,
      ],
      ['Esp. (Valor RMR)', formatNum(row.spacingRating89, ' pts', 1)],
    ],
    'b89-rqd-espaciamiento-boxplot': [
      ['RQD (%)', formatNum(row.rqdPct, '%', 1)],
      [
        'Espaciamiento',
        row.spacingMm !== null
          ? `${row.spacingMm.toFixed(1)} mm${row.spacingCode ? ` (${row.spacingCode})` : ''}`
          : row.spacingCode,
      ],
      ['Esp. (Valor RMR)', formatNum(row.spacingRating89, ' pts', 1)],
      ['Frec. Fracturas', formatNum(row.ffPerM, ' m⁻¹', 2)],
    ],
  };

  return [...common, ...(bySection[sectionId] || [])]
    .filter((pair): pair is [string, string] => pair[1] !== null && pair[1] !== '')
    .map(([label, value]) => ({ label, value }));
}

export function ChartDetailPanel({ dataset }: ChartDetailPanelProps) {
  const { selectedRowId, highlightedRowId, setSelectedRowId, setHighlightedRowId } = useValidationStore();

  const rowMap = useMemo(() => {
    const m = new Map<number, NormalizedRow>();
    if (dataset) {
      for (const r of dataset.rows) m.set(r.rowId, r);
    }
    return m;
  }, [dataset]);

  const issueByRow = useMemo(() => {
    const m = new Map<number, ValidationIssue>();
    if (dataset) {
      for (const i of dataset.issues) m.set(i.rowId, i);
    }
    return m;
  }, [dataset]);

  const orderedIssues = useMemo(() => {
    if (!dataset) return [];
    const anomalies = dataset.issues.filter((i) => i.severity !== 'ok');
    const rest = dataset.issues.filter((i) => i.severity === 'ok');
    return [...anomalies, ...rest];
  }, [dataset]);

  if (!dataset) {
    return (
      <div className="flex h-full items-center justify-center p-5 text-center text-xs text-slate-400">
        Sin datos cargados.
      </div>
    );
  }

  const activeRow = selectedRowId !== null ? rowMap.get(selectedRowId) ?? null : null;
  const activeIssue = selectedRowId !== null ? issueByRow.get(selectedRowId) ?? null : null;

  const counts = {
    ok: dataset.issues.filter((i) => i.severity === 'ok').length,
    warning: dataset.issues.filter((i) => i.severity === 'warning').length,
    error: dataset.issues.filter((i) => i.severity === 'error').length,
  };

  const navigateIssue = (dir: -1 | 1) => {
    if (orderedIssues.length === 0) return;
    if (selectedRowId === null) {
      setSelectedRowId(orderedIssues[0].rowId);
      return;
    }
    const idx = orderedIssues.findIndex((i) => i.rowId === selectedRowId);
    const nextIdx = idx === -1 ? 0 : (idx + dir + orderedIssues.length) % orderedIssues.length;
    setSelectedRowId(orderedIssues[nextIdx].rowId);
  };

  if (activeRow) {
    const metrics = buildMetrics(activeRow, dataset.sectionId);
    const sev = activeIssue?.severity ?? 'ok';

    return (
      <div className="flex h-full flex-col gap-3 overflow-hidden p-4 text-xs">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-navy-800 pb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {sev === 'ok' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> OK
                </span>
              ) : sev === 'warning' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-3 w-3" /> Alerta
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                  <XCircle className="h-3 w-3" /> Error
                </span>
              )}
              <span className="font-mono text-[11px] text-slate-400">Fila #{activeRow.excelRow}</span>
            </div>
            <h4 className="mt-1 truncate text-sm font-extrabold text-slate-100">
              {activeRow.sondaje} · Corrida {activeRow.corrida}
            </h4>
          </div>

          <button
            type="button"
            onClick={() => setSelectedRowId(null)}
            title="Volver a la lista"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-navy-800 bg-navy-900 px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
          >
            <RotateCcw className="h-3 w-3" />
            Lista
          </button>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateIssue(-1)}
            className="inline-flex items-center gap-1 rounded-lg border border-navy-800 bg-navy-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-[var(--accent)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Anterior
          </button>
          <span className="font-mono text-[11px] text-slate-400">
            {orderedIssues.findIndex((i) => i.rowId === activeRow.rowId) + 1} / {orderedIssues.length}
          </span>
          <button
            type="button"
            onClick={() => navigateIssue(1)}
            className="inline-flex items-center gap-1 rounded-lg border border-navy-800 bg-navy-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-[var(--accent)]"
          >
            Siguiente
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {activeIssue && (
          <div
            className={`shrink-0 rounded-xl border p-3 ${
              sev === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10'
                : sev === 'warning'
                  ? 'border-amber-500/35 bg-amber-500/10'
                  : 'border-rose-500/35 bg-rose-500/10'
            }`}
          >
            <div className="font-bold text-slate-100">{activeIssue.summary}</div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{activeIssue.detail}</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
              <div className="rounded-lg bg-black/5 px-2 py-1.5 dark:bg-white/5">
                <div className="text-slate-400">Medido</div>
                <div className="truncate font-mono font-bold text-slate-100">{activeIssue.measuredLabel}</div>
              </div>
              <div className="rounded-lg bg-black/5 px-2 py-1.5 dark:bg-white/5">
                <div className="text-slate-400">Esperado</div>
                <div className="truncate font-mono font-bold text-slate-100">{activeIssue.expectedLabel}</div>
              </div>
              <div className="rounded-lg bg-black/5 px-2 py-1.5 dark:bg-white/5">
                <div className="text-slate-400">Delta</div>
                <div className="truncate font-mono font-bold text-slate-100">{activeIssue.deltaLabel}</div>
              </div>
            </div>
          </div>
        )}

        <div className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Parámetros de la corrida
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-1.5 pb-1">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-lg border border-navy-800 bg-navy-900/70 px-2.5 py-1.5">
                <div className="truncate text-[10px] text-slate-400">{m.label}</div>
                <div className="truncate font-mono text-[11px] font-semibold text-slate-100">{m.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-4 text-xs">
      <div className="shrink-0 rounded-xl border border-dashed border-navy-700 bg-navy-900/60 p-3">
        <div className="flex items-center gap-2 font-bold text-slate-100">
          <MousePointerClick className="h-4 w-4 text-[var(--accent-text)]" />
          <span>Detalle de corrida</span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Selecciona un punto en el gráfico o en la lista para ver sus parámetros.
        </p>
      </div>

      <div className="grid shrink-0 grid-cols-3 gap-1.5 text-center">
        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2 py-1.5">
          <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">OK</div>
          <div className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300">{counts.ok}</div>
        </div>
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 py-1.5">
          <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">Alertas</div>
          <div className="font-mono text-sm font-extrabold text-amber-700 dark:text-amber-300">{counts.warning}</div>
        </div>
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2 py-1.5">
          <div className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">Errores</div>
          <div className="font-mono text-sm font-extrabold text-rose-700 dark:text-rose-300">{counts.error}</div>
        </div>
      </div>

      <div className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        {counts.error + counts.warning > 0 ? 'Anomalías prioritarias y corridas' : 'Corridas registradas'}
      </div>

      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
        {orderedIssues.slice(0, 60).map((iss) => {
          const isHov = highlightedRowId === iss.rowId;
          return (
            <button
              key={`${iss.rowId}-${iss.code}`}
              type="button"
              onMouseEnter={() => setHighlightedRowId(iss.rowId)}
              onMouseLeave={() => setHighlightedRowId(null)}
              onClick={() => setSelectedRowId(iss.rowId)}
              className={`flex w-full items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                isHov
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-navy-800 bg-navy-900/60 hover:border-navy-600'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      iss.severity === 'ok'
                        ? 'bg-emerald-500'
                        : iss.severity === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                  />
                  <span className="truncate font-bold text-slate-100">
                    {iss.sondaje} · #{iss.corrida}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-400">{iss.summary}</div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-bold text-slate-300">{iss.deltaLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
