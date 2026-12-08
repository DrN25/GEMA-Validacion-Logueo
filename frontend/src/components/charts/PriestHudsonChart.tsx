import { useEffect, useMemo, useState } from 'react';
import { useValidationStore } from '../../store/useValidationStore';
import type { BandStatus, HoverPointState, NormalizedRow } from '../../types/validation';
import {
  evaluatePriestHudson,
  LAMBDA_CTRL_MAX,
  LAMBDA_CTRL_MIN,
  phTeorico,
} from '../../utils/geomechMath';
import { ExpandableChartCard } from '../ui/ExpandableChartCard';
import { FloatingTooltip } from '../ui/FloatingTooltip';

interface PriestHudsonChartProps {
  rows: NormalizedRow[];
  darkMode: boolean;
}

interface PhPoint {
  row: NormalizedRow;
  ff: number;
  rqd: number;
  status: BandStatus;
  theoretical: number;
  delta: number;
}

export function PriestHudsonChart({ rows, darkMode }: PriestHudsonChartProps) {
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

  const points: PhPoint[] = useMemo(() => {
    const out: PhPoint[] = [];
    for (const row of rows) {
      if (row.rqdPct === null) continue;
      const ff =
        row.ffPerM ??
        (row.spacingMm && row.spacingMm > 0
          ? 1000 / row.spacingMm
          : row.fracNaturales !== null && row.avanceM && row.avanceM > 0
            ? row.fracNaturales / row.avanceM
            : null);
      if (ff === null || ff < 0) continue;
      const ev = evaluatePriestHudson(row.rqdPct, ff);
      out.push({
        row,
        ff,
        rqd: row.rqdPct,
        status: ev.status,
        theoretical: ev.theoretical,
        delta: ev.delta,
      });
    }
    return out;
  }, [rows]);

  const xMax = useMemo(() => {
    const maxFf = points.reduce((acc, p) => Math.max(acc, p.ff), 40);
    return Math.min(80, Math.max(40, Math.ceil(maxFf / 5) * 5));
  }, [points]);

  const pal = darkMode
    ? {
        bg: '#08121A',
        grid: '#16303D',
        axis: '#3B6475',
        text: '#E6F0EE',
        muted: '#94A3B8',
        theo: '#2DD4BF',
        minC: '#60A5FA',
        maxC: '#F87171',
        dentro: '#10B981',
        sobre: '#F59E0B',
        bajo: '#FB7185',
      }
    : {
        bg: '#FFFFFF',
        grid: '#E2EFEC',
        axis: '#64748B',
        text: '#0F172A',
        muted: '#475569',
        theo: '#047857',
        minC: '#2563EB',
        maxC: '#DC2626',
        dentro: '#059669',
        sobre: '#D97706',
        bajo: '#E11D48',
      };

  const renderSvg = (isModal: boolean) => {
    const W = 920;
    const H = 430;
    const pad = { l: 64, r: 28, t: 28, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const sx = (v: number) => pad.l + (Math.max(0, Math.min(xMax, v)) / xMax) * pw;
    const sy = (v: number) => pad.t + ph - (Math.max(0, Math.min(100, v)) / 100) * ph;

    const theoPath = Array.from({ length: 121 }, (_, i) => {
      const f = (i / 120) * xMax;
      return `${i === 0 ? 'M' : 'L'}${sx(f).toFixed(2)},${sy(phTeorico(f)).toFixed(2)}`;
    }).join('');

    const minPath = LAMBDA_CTRL_MIN.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join('');
    const maxPath = LAMBDA_CTRL_MAX.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join('');

    const xTicks = Array.from({ length: Math.floor(xMax / 5) + 1 }, (_, i) => i * 5);
    const yTicks = [0, 20, 40, 60, 80, 100];

    return (
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full select-none ${isModal ? 'h-[66vh]' : 'h-[355px]'}`}
          role="img"
          aria-label="Frecuencia de Fracturas vs RQD (Priest y Hudson)"
          onMouseLeave={() => setHover(null)}
        >
          <rect x={0} y={0} width={W} height={H} fill={pal.bg} rx={12} />

          {xTicks.map((t) => (
            <g key={`x-${t}`}>
              <line x1={sx(t)} y1={pad.t} x2={sx(t)} y2={H - pad.b} stroke={pal.grid} strokeDasharray="3 4" />
              <text x={sx(t)} y={H - pad.b + 18} textAnchor="middle" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {t}
              </text>
            </g>
          ))}
          {yTicks.map((t) => (
            <g key={`y-${t}`}>
              <line x1={pad.l} y1={sy(t)} x2={W - pad.r} y2={sy(t)} stroke={pal.grid} strokeDasharray="3 4" />
              <text x={pad.l - 10} y={sy(t) + 4} textAnchor="end" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {t}
              </text>
            </g>
          ))}

          <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />
          <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />

          <path d={minPath} fill="none" stroke={pal.minC} strokeWidth="2.2" strokeDasharray="5 4" />
          <path d={maxPath} fill="none" stroke={pal.maxC} strokeWidth="2.2" strokeDasharray="5 4" />
          <path d={theoPath} fill="none" stroke={pal.theo} strokeWidth="2.8" />

          {points.map((pt) => {
            const isHighlighted = pt.row.rowId === highlightedRowId || pt.row.rowId === selectedRowId;
            const fill = pt.status === 'dentro' ? pal.dentro : pt.status === 'sobre' ? pal.sobre : pal.bajo;
            return (
              <circle
                key={`ph-${pt.row.rowId}`}
                cx={sx(pt.ff)}
                cy={sy(pt.rqd)}
                r={isHighlighted ? 7.2 : pt.status === 'dentro' ? 3.8 : 4.8}
                fill={fill}
                fillOpacity={0.82}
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
                      { label: 'FF (m⁻¹)', value: `${pt.ff.toFixed(2)}` },
                      { label: 'RQD medido', value: `${pt.rqd.toFixed(1)}%` },
                      { label: 'Priest & Hudson teórico', value: `${pt.theoretical.toFixed(1)}%`, tone: 'cyan' },
                      {
                        label: 'Banda de control',
                        value: pt.status === 'dentro' ? 'Dentro' : pt.status === 'sobre' ? 'Sobre límite' : 'Bajo límite',
                        tone: pt.status === 'dentro' ? 'emerald' : pt.status === 'sobre' ? 'amber' : 'rose',
                      },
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
            Frecuencia de Fracturas FF (λ / m)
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
            RQD (%)
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5" style={{ backgroundColor: pal.theo }} />
            Curva Teórica 100·e^(-0.1λ)·(0.1λ+1)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed" style={{ borderColor: pal.minC }} />
            Control Mínimo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed" style={{ borderColor: pal.maxC }} />
            Control Máximo
          </span>
        </div>

        <FloatingTooltip hover={hover} darkMode={darkMode} />
      </div>
    );
  };

  return (
    <ExpandableChartCard
      title="FF/1m vs RQD (%) — Relación Priest & Hudson (1976)"
      subtitle={`${points.length} corridas evaluadas frente a envolventes de control empírico`}
      darkMode={darkMode}
    >
      {renderSvg}
    </ExpandableChartCard>
  );
}
