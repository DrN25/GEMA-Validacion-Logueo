import { useEffect, useMemo, useState } from 'react';
import { useValidationStore } from '../../store/useValidationStore';
import type { BandStatus, FrameworkId, HoverPointState, NormalizedRow } from '../../types/validation';
import {
  BIENIAWSKI_CURVES,
  computeLogBoxplots,
  computeLogDomain,
  evalBienMax,
  evalBienMid,
  evalBienMin,
  evaluateBieniawskiBand,
} from '../../utils/geomechMath';
import { ExpandableChartCard } from '../ui/ExpandableChartCard';
import { FloatingTooltip } from '../ui/FloatingTooltip';

interface RqdSpacingChartProps {
  framework: FrameworkId;
  withBoxplots: boolean;
  rows: NormalizedRow[];
  darkMode: boolean;
}

interface ChartPoint {
  row: NormalizedRow;
  x: number;
  y: number;
  status: BandStatus;
  ff: number;
  delta: number;
}

const LOG_TICKS_DEFAULT = [10, 20, 30, 50, 70, 100, 150, 200, 300, 500, 700, 1000, 1500, 2000, 3000, 5000, 10000];

export function RqdSpacingChart({ framework, withBoxplots, rows, darkMode }: RqdSpacingChartProps) {
  const { highlightedRowId, selectedRowId, setHighlightedRowId, setSelectedRowId } = useValidationStore();
  const [hover, setHover] = useState<HoverPointState | null>(null);
  const [showScatter, setShowScatter] = useState(true);
  const [showCurves, setShowCurves] = useState(true);

  useEffect(() => {
    const clear = () => setHover(null);
    window.addEventListener('scroll', clear, true);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('scroll', clear, true);
      window.removeEventListener('blur', clear);
    };
  }, []);

  const isBarton = framework === 'bartonQ';

  const points: ChartPoint[] = useMemo(() => {
    const out: ChartPoint[] = [];
    for (const row of rows) {
      if (row.spacingMm === null || row.spacingMm <= 0) continue;
      const y = isBarton ? (row.rqdQBarton ?? (row.rqdPct !== null ? Math.max(10, row.rqdPct) : null)) : row.rqdPct;
      if (y === null) continue;
      const clampedY = Math.max(0, Math.min(100, y));
      const band = evaluateBieniawskiBand(clampedY, row.spacingMm);
      out.push({
        row,
        x: row.spacingMm,
        y: clampedY,
        status: band.status,
        ff: 1000 / row.spacingMm,
        delta: band.delta,
      });
    }
    return out;
  }, [rows, isBarton]);

  const { xMin, xMax } = useMemo(() => computeLogDomain(points.map((p) => p.x)), [points]);

  const boxplots = useMemo(
    () => (withBoxplots ? computeLogBoxplots(points.map((p) => ({ x: p.x, y: p.y })), 5) : []),
    [withBoxplots, points]
  );

  const pal = darkMode
    ? {
        bg: '#08121A',
        grid: '#16303D',
        axis: '#3B6475',
        text: '#E6F0EE',
        muted: '#94A3B8',
        minCurve: '#60A5FA',
        midCurve: '#2DD4BF',
        maxCurve: '#F87171',
        dentro: '#10B981',
        sobre: '#F59E0B',
        bajo: '#FB7185',
        boxFill: 'rgba(139, 92, 246, 0.28)',
        boxStroke: '#C4B5FD',
        boxMedian: '#FBBF24',
        qFloor: '#38BDF8',
      }
    : {
        bg: '#FFFFFF',
        grid: '#E2EFEC',
        axis: '#64748B',
        text: '#0F172A',
        muted: '#475569',
        minCurve: '#2563EB',
        midCurve: '#047857',
        maxCurve: '#DC2626',
        dentro: '#059669',
        sobre: '#D97706',
        bajo: '#E11D48',
        boxFill: 'rgba(109, 40, 217, 0.22)',
        boxStroke: '#6D28D9',
        boxMedian: '#D97706',
        qFloor: '#0284C7',
      };

  const renderSvg = (isModal: boolean) => {
    const W = 940;
    const H = withBoxplots ? 470 : 440;
    const pad = { l: 64, r: 28, t: withBoxplots ? 56 : 32, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const lMin = Math.log10(xMin);
    const lMax = Math.log10(xMax);
    const sx = (mm: number) => pad.l + ((Math.log10(Math.max(xMin, Math.min(xMax, mm))) - lMin) / (lMax - lMin)) * pw;
    const sy = (rqd: number) => pad.t + ph - (Math.max(0, Math.min(100, rqd)) / 100) * ph;

    const xTicks = LOG_TICKS_DEFAULT.filter((v) => v >= xMin && v <= xMax);
    const yTicks = [0, 10, 20, 40, 60, 80, 100];

    const buildCurvePath = (fn: (mm: number) => number, fromMm: number, toMm: number) => {
      const a = Math.max(xMin, fromMm);
      const b = Math.min(xMax, toMm);
      if (a >= b) return '';
      const steps = 110;
      let d = '';
      const la = Math.log10(a);
      const lb = Math.log10(b);
      for (let i = 0; i <= steps; i++) {
        const mm = Math.pow(10, la + (i / steps) * (lb - la));
        const rqd = fn(mm);
        d += `${i === 0 ? 'M' : 'L'}${sx(mm).toFixed(2)},${sy(rqd).toFixed(2)}`;
      }
      return d;
    };

    const pMin = buildCurvePath(evalBienMin, 90, xMax);
    const pMid = buildCurvePath(evalBienMid, 35.5, xMax);
    const pMax = buildCurvePath(evalBienMax, 14, xMax);

    return (
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full select-none ${isModal ? 'h-[66vh]' : 'h-[355px]'}`}
          role="img"
          aria-label="RQD versus Espaciamiento en escala logarítmica"
          onMouseLeave={() => setHover(null)}
        >
          <rect x={0} y={0} width={W} height={H} fill={pal.bg} rx={12} />

          {/* Grid X & Bottom Axis + Top Inverted Frequency Axis */}
          {xTicks.map((t) => {
            const x = sx(t);
            const ff = 1000 / t;
            const ffLabel = ff >= 10 ? ff.toFixed(0) : ff >= 1 ? ff.toFixed(1) : ff.toFixed(2);
            return (
              <g key={`log-${t}`}>
                <line x1={x} y1={pad.t} x2={x} y2={H - pad.b} stroke={pal.grid} strokeDasharray="3 4" />
                <text x={x} y={H - pad.b + 18} textAnchor="middle" fill={pal.muted} fontSize="10.5" fontFamily="monospace">
                  {t}
                </text>
                {withBoxplots && (
                  <text x={x} y={pad.t - 8} textAnchor="middle" fill={pal.muted} fontSize="10" fontFamily="monospace">
                    {ffLabel}
                  </text>
                )}
              </g>
            );
          })}

          {yTicks.map((t) => (
            <g key={`y-${t}`}>
              <line x1={pad.l} y1={sy(t)} x2={W - pad.r} y2={sy(t)} stroke={pal.grid} strokeDasharray="3 4" />
              <text x={pad.l - 10} y={sy(t) + 4} textAnchor="end" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {t}
              </text>
            </g>
          ))}

          {/* Frame Axes */}
          <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />
          <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke={pal.axis} strokeWidth="1.5" />
          {withBoxplots && <line x1={pad.l} y1={pad.t} x2={W - pad.r} y2={pad.t} stroke={pal.axis} strokeWidth="1.2" />}

          {/* Q de Barton RQD_Q = 10% floor reference */}
          {isBarton && (
            <g>
              <line x1={pad.l} y1={sy(10)} x2={W - pad.r} y2={sy(10)} stroke={pal.qFloor} strokeWidth="1.5" strokeDasharray="5 4" />
              <text x={W - pad.r - 6} y={sy(10) - 5} textAnchor="end" fill={pal.qFloor} fontSize="10" fontWeight="700">
                Piso Q Barton (RQD_Q = 10%)
              </text>
            </g>
          )}

          {/* Bieniawski Curves */}
          {showCurves && (
            <g>
              {pMin && <path d={pMin} fill="none" stroke={pal.minCurve} strokeWidth="2.4" />}
              {pMid && <path d={pMid} fill="none" stroke={pal.midCurve} strokeWidth="2.4" strokeDasharray="6 4" />}
              {pMax && <path d={pMax} fill="none" stroke={pal.maxCurve} strokeWidth="2.4" />}
            </g>
          )}

          {/* Scatter points */}
          {showScatter &&
            points.map((pt) => {
              const isHighlighted = pt.row.rowId === highlightedRowId || pt.row.rowId === selectedRowId;
              const fill = pt.status === 'dentro' ? pal.dentro : pt.status === 'sobre' ? pal.sobre : pal.bajo;
              return (
                <circle
                  key={`pt-${pt.row.rowId}`}
                  cx={sx(pt.x)}
                  cy={sy(pt.y)}
                  r={isHighlighted ? 7.2 : pt.status === 'dentro' ? 3.5 : 4.5}
                  fill={fill}
                  fillOpacity={pt.status === 'dentro' ? 0.58 : 0.88}
                  stroke={isHighlighted ? (darkMode ? '#FFFFFF' : '#0B313B') : pal.bg}
                  strokeWidth={isHighlighted ? 2.2 : 0.9}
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
                        { label: 'Espaciamiento', value: `${pt.x.toFixed(1)} mm` },
                        { label: 'Frec. Fract. (1000/Esp)', value: `${pt.ff.toFixed(2)} m⁻¹`, tone: 'cyan' },
                        { label: isBarton ? 'RQD (Q Barton)' : 'RQD (%)', value: `${pt.y.toFixed(1)}%` },
                        {
                          label: 'Banda Chart D',
                          value:
                            pt.status === 'dentro'
                              ? 'Dentro de banda'
                              : pt.status === 'sobre'
                                ? `Sobre máx (+${pt.delta.toFixed(1)}%)`
                                : `Bajo mín (${pt.delta.toFixed(1)}%)`,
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

          {/* Tukey Boxplots (12 log bins, n >= 5) */}
          {withBoxplots &&
            boxplots.map((bin) => {
              const xCenter = sx(bin.centerX);
              const xLeft = sx(bin.startX);
              const xRight = sx(bin.endX);
              const boxW = Math.max(10, (xRight - xLeft) * 0.45);
              const yQ3 = sy(bin.q3);
              const yQ1 = sy(bin.q1);
              const yMed = sy(bin.median);
              const yHi = sy(bin.whisHi);
              const yLo = sy(bin.whisLo);

              return (
                <g
                  key={`box-${bin.index}`}
                  className="cursor-pointer"
                  onMouseMove={(e) =>
                    setHover({
                      rowId: -1000 - bin.index,
                      clientX: e.clientX,
                      clientY: e.clientY,
                      borderColor: pal.boxStroke,
                      title: `Boxplot Bin #${bin.index + 1} · ${bin.startX.toFixed(0)}–${bin.endX.toFixed(0)} mm`,
                      lines: [
                        { label: 'Corridas en bin (n ≥ 5)', value: `${bin.count}`, tone: 'cyan' },
                        { label: 'Bigote sup. / Q3', value: `${bin.whisHi.toFixed(1)}% / ${bin.q3.toFixed(1)}%` },
                        { label: 'Mediana RQD', value: `${bin.median.toFixed(1)}%`, tone: 'amber' },
                        { label: 'Q1 / Bigote inf.', value: `${bin.q1.toFixed(1)}% / ${bin.whisLo.toFixed(1)}%` },
                      ],
                    })
                  }
                  onMouseLeave={() => setHover(null)}
                >
                  <line x1={xCenter} y1={yHi} x2={xCenter} y2={yLo} stroke={pal.boxStroke} strokeWidth="1.5" />
                  <line x1={xCenter - boxW * 0.35} y1={yHi} x2={xCenter + boxW * 0.35} y2={yHi} stroke={pal.boxStroke} strokeWidth="1.5" />
                  <line x1={xCenter - boxW * 0.35} y1={yLo} x2={xCenter + boxW * 0.35} y2={yLo} stroke={pal.boxStroke} strokeWidth="1.5" />
                  <rect
                    x={xCenter - boxW / 2}
                    y={yQ3}
                    width={boxW}
                    height={Math.max(2, yQ1 - yQ3)}
                    fill={pal.boxFill}
                    stroke={pal.boxStroke}
                    strokeWidth="1.5"
                    rx={2}
                  />
                  <line x1={xCenter - boxW / 2} y1={yMed} x2={xCenter + boxW / 2} y2={yMed} stroke={pal.boxMedian} strokeWidth="2.4" />
                </g>
              );
            })}

          {/* Axis Labels */}
          {withBoxplots && (
            <text x={pad.l + pw / 2} y={18} textAnchor="middle" fill={pal.text} fontSize="11.5" fontWeight="700">
              Frecuencia de Fracturas por Metro Lineal — FF = 1000 / Espaciamiento (m⁻¹)
            </text>
          )}
          <text x={pad.l + pw / 2} y={H - 14} textAnchor="middle" fill={pal.text} fontSize="12" fontWeight="700">
            Espaciamiento de Discontinuidades (mm, escala logarítmica)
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
            {isBarton ? 'RQD (Q de Barton, piso 10%)' : 'RQD (%)'}
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4" style={{ backgroundColor: pal.minCurve }} />
              {BIENIAWSKI_CURVES.min.name}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed" style={{ borderColor: pal.midCurve }} />
              {BIENIAWSKI_CURVES.mid.name}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4" style={{ backgroundColor: pal.maxCurve }} />
              {BIENIAWSKI_CURVES.max.name}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.dentro }} />
              Dentro ({points.filter((p) => p.status === 'dentro').length})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.sobre }} />
              Sobre máx ({points.filter((p) => p.status === 'sobre').length})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.bajo }} />
              Bajo mín ({points.filter((p) => p.status === 'bajo').length})
            </span>
            {withBoxplots && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-violet-600 dark:text-violet-300">
                Cajas Tukey ({boxplots.length} bins n ≥ 5)
              </span>
            )}
          </div>
        </div>

        <FloatingTooltip hover={hover} darkMode={darkMode} />
      </div>
    );
  };

  return (
    <ExpandableChartCard
      title={
        withBoxplots
          ? `${isBarton ? 'RQD (Q Barton)' : 'RQD'} + Espaciamiento (mm) + Frec. Fract. (Boxplot)`
          : `${isBarton ? 'RQD (Q Barton)' : 'RQD'} vs Espaciamiento (mm) — Banda Chart D`
      }
      subtitle={`${points.length} corridas · Dominio log [${xMin} – ${xMax} mm]`}
      darkMode={darkMode}
      headerRight={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowScatter((s) => !s)}
            className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
              showScatter
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-navy-800 bg-navy-950 text-slate-400'
            }`}
          >
            Puntos
          </button>
          <button
            type="button"
            onClick={() => setShowCurves((s) => !s)}
            className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
              showCurves
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-navy-800 bg-navy-950 text-slate-400'
            }`}
          >
            Curvas
          </button>
        </div>
      }
    >
      {renderSvg}
    </ExpandableChartCard>
  );
}
