import { useEffect, useMemo, useState } from 'react';
import { useValidationStore } from '../../store/useValidationStore';
import type { HoverPointState, NormalizedRow, ValidationIssue } from '../../types/validation';
import {
  ratingContinuoResistencia,
  ratingContinuoRqd,
  ratingDiscretoResistencia,
  ratingDiscretoRqd,
  UCS_ANCHORS_X,
  ucsFromCode,
} from '../../utils/geomechMath';
import { ExpandableChartCard } from '../ui/ExpandableChartCard';
import { FloatingTooltip } from '../ui/FloatingTooltip';

interface AbacoRatingChartProps {
  mode: 'rqd' | 'ucs';
  rows: NormalizedRow[];
  issues: ValidationIssue[];
  darkMode: boolean;
}

interface PlotPoint {
  row: NormalizedRow;
  issue?: ValidationIssue;
  x: number;
  yRecorded: number;
  yContinuous: number;
  yDiscrete: number;
  isError: boolean;
}

export function AbacoRatingChart({ mode, rows, issues, darkMode }: AbacoRatingChartProps) {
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

  const issueByRow = useMemo(() => {
    const m = new Map<number, ValidationIssue>();
    for (const iss of issues) m.set(iss.rowId, iss);
    return m;
  }, [issues]);

  const isRqd = mode === 'rqd';
  const xMin = 0;
  const xMax = isRqd ? 100 : 260;
  const yMin = 0;
  const yMax = isRqd ? 20 : 15;

  const points: PlotPoint[] = useMemo(() => {
    const out: PlotPoint[] = [];
    for (const row of rows) {
      if (isRqd) {
        if (row.rqdPct === null) continue;
        const x = Math.max(0, Math.min(100, row.rqdPct));
        const yContinuous = ratingContinuoRqd(x);
        const yDiscrete = ratingDiscretoRqd(x);
        const yRecorded = row.rqdRating89 ?? yDiscrete;
        const iss = issueByRow.get(row.rowId);
        out.push({
          row,
          issue: iss,
          x,
          yRecorded,
          yContinuous,
          yDiscrete,
          isError: iss ? iss.severity !== 'ok' : false,
        });
      } else {
        const xRaw = row.ucsMpa ?? ucsFromCode(row.resistenciaCode);
        if (xRaw === null) continue;
        const x = Math.max(0, Math.min(260, xRaw));
        const yContinuous = ratingContinuoResistencia(x);
        const yDiscrete = ratingDiscretoResistencia(x);
        const yRecorded = row.resRating89 ?? yDiscrete;
        const iss = issueByRow.get(row.rowId);
        out.push({
          row,
          issue: iss,
          x,
          yRecorded,
          yContinuous,
          yDiscrete,
          isError: iss ? iss.severity !== 'ok' : false,
        });
      }
    }
    return out;
  }, [rows, isRqd, issueByRow]);

  const continuousPath = useMemo(() => {
    const W = 920;
    const H = 430;
    const pad = { l: 64, r: 28, t: 28, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const sx = (v: number) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const sy = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    const steps = 120;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = isRqd ? ratingContinuoRqd(x) : ratingContinuoResistencia(x);
      d += `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(2)},${sy(y).toFixed(2)}`;
    }
    return d;
  }, [isRqd, xMax, yMax]);

  const discretePath = useMemo(() => {
    const W = 920;
    const H = 430;
    const pad = { l: 64, r: 28, t: 28, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const sx = (v: number) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const sy = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    const breaks = isRqd
      ? [
          [0, 3],
          [25, 3],
          [25, 8],
          [50, 8],
          [50, 13],
          [75, 13],
          [75, 17],
          [90, 17],
          [90, 20],
          [100, 20],
        ]
      : [
          [0, 0],
          [1, 0],
          [1, 1],
          [5, 1],
          [5, 2],
          [25, 2],
          [25, 4],
          [50, 4],
          [50, 7],
          [100, 7],
          [100, 12],
          [250, 12],
          [250, 15],
          [260, 15],
        ];
    return breaks.map(([vx, vy], idx) => `${idx === 0 ? 'M' : 'L'}${sx(vx).toFixed(2)},${sy(vy).toFixed(2)}`).join('');
  }, [isRqd, xMax, yMax]);

  const pal = darkMode
    ? {
        bg: '#08121A',
        grid: '#16303D',
        axis: '#3B6475',
        text: '#E6F0EE',
        muted: '#94A3B8',
        curve: '#2DD4BF',
        step: '#38BDF8',
        ok: '#10B981',
        err: '#FB7185',
      }
    : {
        bg: '#FFFFFF',
        grid: '#E2EFEC',
        axis: '#64748B',
        text: '#0F172A',
        muted: '#475569',
        curve: '#047857',
        step: '#0284C7',
        ok: '#059669',
        err: '#E11D48',
      };

  const renderSvg = (isModal: boolean) => {
    const W = 920;
    const H = 430;
    const pad = { l: 64, r: 28, t: 28, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const sx = (v: number) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const sy = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    const xTicks = isRqd ? [0, 10, 25, 40, 50, 60, 75, 90, 100] : UCS_ANCHORS_X.filter((_, i) => i % 2 === 0 || i === UCS_ANCHORS_X.length - 1);
    const yTicks = isRqd ? [0, 3, 5, 8, 10, 13, 15, 17, 20] : [0, 1, 2, 4, 7, 10, 12, 15];

    return (
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full select-none ${isModal ? 'h-[62vh]' : 'h-[370px]'}`}
          role="img"
          aria-label={isRqd ? 'Ábaco RQD vs Rating RMR 89' : 'Ábaco Resistencia UCS vs Rating RMR 89'}
          onMouseLeave={() => setHover(null)}
        >
          <rect x={0} y={0} width={W} height={H} fill={pal.bg} rx={12} />

          {/* Gridlines */}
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

          {/* Axes */}
          <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />
          <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />

          {/* Discrete steps & Continuous abaco curve */}
          <path d={discretePath} fill="none" stroke={pal.step} strokeWidth="2" strokeDasharray="6 4" opacity={0.9} />
          <path d={continuousPath} fill="none" stroke={pal.curve} strokeWidth="2.8" />

          {/* Vertical discrepancy stems for anomalies */}
          {points
            .filter((p) => p.isError || p.row.rowId === highlightedRowId || p.row.rowId === selectedRowId)
            .map((p) => (
              <line
                key={`stem-${p.row.rowId}`}
                x1={sx(p.x)}
                y1={sy(p.yRecorded)}
                x2={sx(p.x)}
                y2={sy(p.yContinuous)}
                stroke={p.isError ? pal.err : pal.curve}
                strokeWidth="1.4"
                strokeDasharray="2 2"
                opacity={0.75}
              />
            ))}

          {/* Scatter points */}
          {points.map((p) => {
            const isHighlighted = p.row.rowId === highlightedRowId || p.row.rowId === selectedRowId;
            const fill = p.isError ? pal.err : pal.ok;
            return (
              <circle
                key={`pt-${p.row.rowId}`}
                cx={sx(p.x)}
                cy={sy(p.yRecorded)}
                r={isHighlighted ? 7.5 : p.isError ? 5.2 : 4}
                fill={fill}
                fillOpacity={p.isError ? 0.92 : 0.72}
                stroke={isHighlighted ? (darkMode ? '#FFFFFF' : '#0B313B') : pal.bg}
                strokeWidth={isHighlighted ? 2.2 : 1.1}
                className="cursor-pointer transition-all"
                onMouseMove={(e) => {
                  setHighlightedRowId(p.row.rowId);
                  setHover({
                    rowId: p.row.rowId,
                    clientX: e.clientX,
                    clientY: e.clientY,
                    borderColor: fill,
                    title: `${p.row.sondaje} · Corrida ${p.row.corrida} (Fila #${p.row.excelRow})`,
                    lines: [
                      {
                        label: isRqd ? 'RQD (%)' : 'UCS (MPa)',
                        value: `${p.x.toFixed(1)}${!isRqd && p.row.resistenciaCode ? ` (${p.row.resistenciaCode})` : ''}`,
                      },
                      { label: 'Rating registrado', value: `${p.yRecorded.toFixed(2)}`, tone: p.isError ? 'rose' : 'default' },
                      { label: 'Ábaco continuo', value: `${p.yContinuous.toFixed(2)}`, tone: 'cyan' },
                      { label: 'Tabla discreta', value: `${p.yDiscrete}`, tone: 'emerald' },
                      {
                        label: 'Estado',
                        value: p.issue?.summary ?? 'OK',
                        tone: p.isError ? 'rose' : 'emerald',
                      },
                    ],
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

          {/* Axis Labels */}
          <text x={pad.l + pw / 2} y={H - 14} textAnchor="middle" fill={pal.text} fontSize="12" fontWeight="700">
            {isRqd ? 'RQD (%)' : 'Resistencia a Compresión Uniaxial — UCS (MPa)'}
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
            {isRqd ? 'Rating RQD (Bieniawski ’89)' : 'Rating Resistencia (Bieniawski ’89)'}
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-5 rounded-full" style={{ backgroundColor: pal.curve }} />
              Ábaco continuo ({isRqd ? 'Chart B Spline' : 'Chart A PCHIP'})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-5 border-t-2 border-dashed" style={{ borderColor: pal.step }} />
              Escalón discreto RMR’89
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.ok }} />
              Conforme ({points.filter((p) => !p.isError).length})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.err }} />
              Desfase / Error ({points.filter((p) => p.isError).length})
            </span>
          </div>
          <span>Pasa el mouse sobre un punto para auditar el puntaje</span>
        </div>

        <FloatingTooltip hover={hover} darkMode={darkMode} />
      </div>
    );
  };

  return (
    <ExpandableChartCard
      title={isRqd ? 'Ábaco RQD (%) vs Valoración RMR’89 (Chart B)' : 'Ábaco Resistencia UCS (MPa) vs Valoración RMR’89 (Chart A)'}
      subtitle={`${points.length} corridas graficadas · Línea punteada vincula el puntaje registrado con el teórico`}
      darkMode={darkMode}
    >
      {renderSvg}
    </ExpandableChartCard>
  );
}
