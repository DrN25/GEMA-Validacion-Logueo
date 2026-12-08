import { useEffect, useMemo, useState } from 'react';
import { useValidationStore } from '../../store/useValidationStore';
import type { HoverPointState, NormalizedRow } from '../../types/validation';
import { ExpandableChartCard } from '../ui/ExpandableChartCard';
import { FloatingTooltip } from '../ui/FloatingTooltip';

interface RmrCorrelationChartProps {
  rows: NormalizedRow[];
  darkMode: boolean;
}

export function RmrCorrelationChart({ rows, darkMode }: RmrCorrelationChartProps) {
  const { highlightedRowId, selectedRowId, setHighlightedRowId, setSelectedRowId } = useValidationStore();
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

  const points = useMemo(() => {
    return rows
      .filter((r) => r.rmr76 !== null && r.rmr89 !== null)
      .map((r) => {
        const rmr76 = r.rmr76 as number;
        const rmr89 = r.rmr89 as number;
        const diff = rmr89 - rmr76;
        return { row: r, rmr76, rmr89, diff, outlier: Math.abs(diff) > 12 };
      });
  }, [rows]);

  const pal = darkMode
    ? {
        bg: '#08121A',
        grid: '#16303D',
        axis: '#3B6475',
        text: '#E6F0EE',
        muted: '#94A3B8',
        diag: '#2DD4BF',
        band: 'rgba(45, 212, 191, 0.08)',
        bandEdge: '#38BDF8',
        ok: '#10B981',
        out: '#FB7185',
      }
    : {
        bg: '#FFFFFF',
        grid: '#E2EFEC',
        axis: '#64748B',
        text: '#0F172A',
        muted: '#475569',
        diag: '#047857',
        band: 'rgba(4, 120, 87, 0.07)',
        bandEdge: '#0284C7',
        ok: '#059669',
        out: '#E11D48',
      };

  const renderSvg = (isModal: boolean) => {
    const W = 920;
    const H = 430;
    const pad = { l: 64, r: 28, t: 28, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const sx = (v: number) => pad.l + (Math.max(0, Math.min(100, v)) / 100) * pw;
    const sy = (v: number) => pad.t + ph - (Math.max(0, Math.min(100, v)) / 100) * ph;

    const ticks = [0, 20, 40, 60, 80, 100];
    const bandPolygon = [
      `${sx(0)},${sy(12)}`,
      `${sx(88)},${sy(100)}`,
      `${sx(100)},${sy(100)}`,
      `${sx(100)},${sy(88)}`,
      `${sx(12)},${sy(0)}`,
      `${sx(0)},${sy(0)}`,
    ].join(' ');

    return (
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full select-none ${isModal ? 'h-[62vh]' : 'h-[370px]'}`}
          role="img"
          aria-label="Correlación RMR 76 versus RMR 89"
          onMouseLeave={() => setHover(null)}
        >
          <rect x={0} y={0} width={W} height={H} fill={pal.bg} rx={12} />

          <polygon points={bandPolygon} fill={pal.band} />

          {ticks.map((t) => (
            <g key={`t-${t}`}>
              <line x1={sx(t)} y1={pad.t} x2={sx(t)} y2={H - pad.b} stroke={pal.grid} strokeDasharray="3 4" />
              <line x1={pad.l} y1={sy(t)} x2={W - pad.r} y2={sy(t)} stroke={pal.grid} strokeDasharray="3 4" />
              <text x={sx(t)} y={H - pad.b + 18} textAnchor="middle" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {t}
              </text>
              <text x={pad.l - 10} y={sy(t) + 4} textAnchor="end" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {t}
              </text>
            </g>
          ))}

          <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />
          <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />

          {/* ±12 pt bounds + 1:1 diagonal */}
          <line x1={sx(0)} y1={sy(12)} x2={sx(88)} y2={sy(100)} stroke={pal.bandEdge} strokeWidth="1.5" strokeDasharray="5 4" />
          <line x1={sx(12)} y1={sy(0)} x2={sx(100)} y2={sy(88)} stroke={pal.bandEdge} strokeWidth="1.5" strokeDasharray="5 4" />
          <line x1={sx(0)} y1={sy(0)} x2={sx(100)} y2={sy(100)} stroke={pal.diag} strokeWidth="2.4" />

          {points.map((pt) => {
            const isHighlighted = pt.row.rowId === highlightedRowId || pt.row.rowId === selectedRowId;
            const fill = pt.outlier ? pal.out : pal.ok;
            return (
              <circle
                key={`rmr-${pt.row.rowId}`}
                cx={sx(pt.rmr76)}
                cy={sy(pt.rmr89)}
                r={isHighlighted ? 7.2 : pt.outlier ? 5.2 : 4}
                fill={fill}
                fillOpacity={0.85}
                stroke={isHighlighted ? (darkMode ? '#FFFFFF' : '#0B313B') : pal.bg}
                strokeWidth={isHighlighted ? 2.2 : 1}
                className="cursor-pointer"
                onMouseMove={(e) => {
                  setHighlightedRowId(pt.row.rowId);
                  setHover({
                    rowId: pt.row.rowId,
                    clientX: e.clientX,
                    clientY: e.clientY,
                    borderColor: fill,
                    title: `${pt.row.sondaje} · Corrida ${pt.row.corrida} (Fila #${pt.row.excelRow})`,
                    lines: [
                      { label: "RMR'76", value: `${pt.rmr76.toFixed(1)}` },
                      { label: "RMR'89", value: `${pt.rmr89.toFixed(1)}` },
                      {
                        label: "Diferencia (89 - 76)",
                        value: `${pt.diff >= 0 ? '+' : ''}${pt.diff.toFixed(1)} pts`,
                        tone: pt.outlier ? 'rose' : 'emerald',
                      },
                      { label: 'Litología', value: pt.row.litologia || '—', tone: 'cyan' },
                    ],
                  });
                }}
                onMouseLeave={() => {
                  setHighlightedRowId(null);
                  setHover(null);
                }}
                onClick={() => setSelectedRowId(selectedRowId === pt.row.rowId ? null : pt.row.rowId)}
              />
            );
          })}

          <text x={pad.l + pw / 2} y={H - 14} textAnchor="middle" fill={pal.text} fontSize="12" fontWeight="700">
            RMR’76 (Bieniawski 1976)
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
            RMR’89 (Bieniawski 1989)
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5" style={{ backgroundColor: pal.diag }} />
            Línea de paridad 1:1
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed" style={{ borderColor: pal.bandEdge }} />
            Banda tolerable ±12 pts
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.out }} />
            Divergencia &gt; 12 pts ({points.filter((p) => p.outlier).length})
          </span>
        </div>

        <FloatingTooltip hover={hover} darkMode={darkMode} />
      </div>
    );
  };

  return (
    <ExpandableChartCard
      title="Correlación RMR’76 vs RMR’89"
      subtitle={`${points.length} corridas con ambos índices · Banda de tolerancia ±12 puntos`}
      darkMode={darkMode}
    >
      {renderSvg}
    </ExpandableChartCard>
  );
}
