import { useEffect, useMemo, useState } from 'react';
import { useValidationStore } from '../../store/useValidationStore';
import type { HoverPointState, NormalizedRow } from '../../types/validation';
import { ExpandableChartCard } from '../ui/ExpandableChartCard';
import { FloatingTooltip } from '../ui/FloatingTooltip';

interface DepthProfilesPanelProps {
  rows: NormalizedRow[];
  darkMode: boolean;
}

type ProfileTab = 'indices' | 'fractures' | 'lengths' | 'joints';

const TABS: { id: ProfileTab; label: string; title: string }[] = [
  { id: 'indices', label: 'RQD / REC / RMR', title: 'Perfil RQD (%), Recuperación (%) y RMR vs Profundidad (m)' },
  { id: 'fractures', label: 'Fracturas / Buzamiento', title: 'Fracturas Naturales por Ángulo de Buzamiento vs Profundidad (m)' },
  { id: 'lengths', label: 'Long. Fracturada vs Trozos >10cm', title: 'Longitud de Roca Fracturada y RQD vs Profundidad (m)' },
  { id: 'joints', label: 'Juntas y Relleno', title: 'Valoraciones de Condición de Juntas (Abertura, Rugosidad, Relleno, Intemperismo)' },
];

interface SeriesDef {
  key: string;
  label: string;
  color: string;
  getValue: (r: NormalizedRow) => number | null;
}

export function DepthProfilesPanel({ rows, darkMode }: DepthProfilesPanelProps) {
  const { highlightedRowId, selectedRowId, setHighlightedRowId, setSelectedRowId } = useValidationStore();
  const [tab, setTab] = useState<ProfileTab>('indices');
  const [hover, setHover] = useState<HoverPointState | null>(null);

  useEffect(() => {
    const clear = () => setHover(null);
    window.addEventListener('scroll', clear, true);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('scroll', clear, true);
      window.removeEventListener('blur', clear);
    };
  }, []);

  const orderedRows = useMemo(() => {
    return rows
      .map((r) => ({ row: r, depth: r.hasta ?? r.profMedia ?? r.desde }))
      .filter((item): item is { row: NormalizedRow; depth: number } => item.depth !== null && Number.isFinite(item.depth))
      .sort((a, b) => a.depth - b.depth);
  }, [rows]);

  const seriesDefs: SeriesDef[] = useMemo(() => {
    if (tab === 'indices') {
      return [
        { key: 'recPct', label: 'REC (%)', color: darkMode ? '#38BDF8' : '#0284C7', getValue: (r) => r.recPct },
        { key: 'rqdPct', label: 'RQD (%)', color: darkMode ? '#2DD4BF' : '#047857', getValue: (r) => r.rqdPct },
        { key: 'rmr89', label: "RMR'89", color: darkMode ? '#FBBF24' : '#D97706', getValue: (r) => r.rmr89 },
        { key: 'rmr76', label: "RMR'76", color: darkMode ? '#C084FC' : '#7C3AED', getValue: (r) => r.rmr76 },
      ];
    }
    if (tab === 'fractures') {
      return [
        { key: 'fracNat', label: 'Frac. Naturales', color: darkMode ? '#2DD4BF' : '#047857', getValue: (r) => r.fracNaturales },
        { key: 'lt30', label: 'Buz < 30°', color: darkMode ? '#38BDF8' : '#0284C7', getValue: (r) => r.fracBuzLt30 },
        { key: 'b30_60', label: 'Buz 30°–60°', color: darkMode ? '#FBBF24' : '#D97706', getValue: (r) => r.fracBuz30_60 },
        { key: 'gt60', label: 'Buz > 60°', color: darkMode ? '#FB7185' : '#E11D48', getValue: (r) => r.fracBuzGt60 },
      ];
    }
    if (tab === 'lengths') {
      return [
        { key: 'recM', label: 'Recuperación (m)', color: darkMode ? '#38BDF8' : '#0284C7', getValue: (r) => r.recM },
        { key: 'longRqdM', label: 'Trozos >10cm (m)', color: darkMode ? '#10B981' : '#047857', getValue: (r) => r.longRqdM },
        { key: 'longFracM', label: 'Roca Fracturada (m)', color: darkMode ? '#FB7185' : '#E11D48', getValue: (r) => r.longRocaFractM },
      ];
    }
    return [
      { key: 'cond89', label: 'Cond. Juntas 89', color: darkMode ? '#2DD4BF' : '#047857', getValue: (r) => r.condJuntas89 },
      { key: 'abertura', label: 'Abertura 89', color: darkMode ? '#38BDF8' : '#0284C7', getValue: (r) => r.aberturaRating89 },
      { key: 'rugosidad', label: 'Rugosidad 89', color: darkMode ? '#FBBF24' : '#D97706', getValue: (r) => r.rugosidadRating89 },
      { key: 'relleno', label: 'Relleno 89', color: darkMode ? '#C084FC' : '#7C3AED', getValue: (r) => r.rellenoRating89 },
      { key: 'intemp', label: 'Intemperismo 89', color: darkMode ? '#FB7185' : '#E11D48', getValue: (r) => r.intemperismoRating89 },
    ];
  }, [tab, darkMode]);

  const { dMin, dMax, yMax } = useMemo(() => {
    const depths = orderedRows.map((o) => o.depth);
    const minD = depths.length ? Math.min(...depths) : 0;
    const maxD = depths.length ? Math.max(...depths) : 100;
    let maxV = 0;
    for (const item of orderedRows) {
      for (const s of seriesDefs) {
        const v = s.getValue(item.row);
        if (v !== null && v > maxV) maxV = v;
      }
    }
    const defaultTop = tab === 'indices' ? 100 : tab === 'lengths' ? 5 : tab === 'joints' ? 30 : 25;
    return {
      dMin: minD,
      dMax: maxD > minD ? maxD : minD + 10,
      yMax: Math.max(defaultTop, Math.ceil((maxV * 1.1) / 5) * 5),
    };
  }, [orderedRows, seriesDefs, tab]);

  const pal = darkMode
    ? { bg: '#08121A', grid: '#16303D', axis: '#3B6475', text: '#E6F0EE', muted: '#94A3B8' }
    : { bg: '#FFFFFF', grid: '#E2EFEC', axis: '#64748B', text: '#0F172A', muted: '#475569' };

  const activeTabInfo = TABS.find((t) => t.id === tab)!;

  const renderSvg = (isModal: boolean) => {
    const W = 940;
    const H = 420;
    const pad = { l: 64, r: 28, t: 28, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const sx = (depth: number) => pad.l + ((depth - dMin) / (dMax - dMin)) * pw;
    const sy = (val: number) => pad.t + ph - (Math.max(0, Math.min(yMax, val)) / yMax) * ph;

    const xTicks = Array.from({ length: 7 }, (_, i) => dMin + (i / 6) * (dMax - dMin));
    const yTicks = Array.from({ length: 6 }, (_, i) => (i / 5) * yMax);

    return (
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full select-none ${isModal ? 'h-[62vh]' : 'h-[370px]'}`}
          role="img"
          aria-label={activeTabInfo.title}
          onMouseLeave={() => setHover(null)}
        >
          <rect x={0} y={0} width={W} height={H} fill={pal.bg} rx={12} />

          {xTicks.map((t, idx) => (
            <g key={`x-${idx}`}>
              <line x1={sx(t)} y1={pad.t} x2={sx(t)} y2={H - pad.b} stroke={pal.grid} strokeDasharray="3 4" />
              <text x={sx(t)} y={H - pad.b + 18} textAnchor="middle" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {t.toFixed(1)}
              </text>
            </g>
          ))}
          {yTicks.map((t, idx) => (
            <g key={`y-${idx}`}>
              <line x1={pad.l} y1={sy(t)} x2={W - pad.r} y2={sy(t)} stroke={pal.grid} strokeDasharray="3 4" />
              <text x={pad.l - 10} y={sy(t) + 4} textAnchor="end" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </text>
            </g>
          ))}

          <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />
          <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />

          {seriesDefs.map((serie) => {
            const validPts = orderedRows
              .map((o) => ({ ...o, val: serie.getValue(o.row) }))
              .filter((p): p is { row: NormalizedRow; depth: number; val: number } => p.val !== null);
            if (validPts.length === 0) return null;

            const pathD = validPts
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${sx(p.depth).toFixed(2)},${sy(p.val).toFixed(2)}`)
              .join('');

            return (
              <g key={serie.key}>
                <path d={pathD} fill="none" stroke={serie.color} strokeWidth="2" opacity={0.9} />
                {validPts.map((p) => {
                  const isHighlighted = p.row.rowId === highlightedRowId || p.row.rowId === selectedRowId;
                  return (
                    <circle
                      key={`${serie.key}-${p.row.rowId}`}
                      cx={sx(p.depth)}
                      cy={sy(p.val)}
                      r={isHighlighted ? 6.5 : 3.2}
                      fill={serie.color}
                      stroke={isHighlighted ? (darkMode ? '#FFFFFF' : '#0B313B') : pal.bg}
                      strokeWidth={isHighlighted ? 2 : 0.8}
                      className="cursor-pointer"
                      onMouseMove={(e) => {
                        setHighlightedRowId(p.row.rowId);
                        setHover({
                          rowId: p.row.rowId,
                          clientX: e.clientX,
                          clientY: e.clientY,
                          borderColor: serie.color,
                          title: `${p.row.sondaje} · Prof. ${p.depth.toFixed(2)} m (Fila #${p.row.excelRow})`,
                          lines: seriesDefs
                            .map((s) => {
                              const v = s.getValue(p.row);
                              return {
                                label: s.label,
                                value: v !== null ? v.toFixed(2) : '—',
                                tone: s.key === serie.key ? ('cyan' as const) : ('default' as const),
                              };
                            }),
                        });
                      }}
                      onMouseLeave={() => {
                        setHighlightedRowId(null);
                        setHover(null);
                      }}
                      onClick={() => setSelectedRowId(selectedRowId === p.row.rowId ? null : p.row.rowId)}
                    />
                  );
                })}
              </g>
            );
          })}

          <text x={pad.l + pw / 2} y={H - 14} textAnchor="middle" fill={pal.text} fontSize="12" fontWeight="700">
            Profundidad (m)
          </text>
          <text
            x={18}
            y={pad.t + ph / 2}
            textAnchor="middle"
            fill={pal.text}
            fontSize="12"
            fontWeight="700"
            transform={`rotate(-90 18 ${pad.t + ph / 2})`}
          >
            {tab === 'indices' ? 'Porcentaje / Índice (%)' : tab === 'lengths' ? 'Longitud (m)' : tab === 'joints' ? 'Valoración RMR' : 'Conteo Fracturas'}
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          {seriesDefs.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>

        <FloatingTooltip hover={hover} darkMode={darkMode} />
      </div>
    );
  };

  return (
    <ExpandableChartCard
      title={activeTabInfo.title}
      subtitle={`${orderedRows.length} corridas ordenadas por profundidad (${dMin.toFixed(1)} m – ${dMax.toFixed(1)} m)`}
      darkMode={darkMode}
      headerRight={
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                tab === t.id
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'border border-navy-800 bg-navy-950 text-slate-300 hover:border-navy-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      {renderSvg}
    </ExpandableChartCard>
  );
}
