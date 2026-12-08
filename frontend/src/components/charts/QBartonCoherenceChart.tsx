import { useEffect, useMemo, useState } from 'react';
import { useValidationStore } from '../../store/useValidationStore';
import type { HoverPointState, NormalizedRow, ValidationIssue } from '../../types/validation';
import {
  classifyQBarton,
  computeQBarton,
  expectedRqdQ,
  rmrFromQ_Barton,
  rmrFromQ_Bieniawski,
} from '../../utils/geomechMath';
import { ExpandableChartCard } from '../ui/ExpandableChartCard';
import { FloatingTooltip } from '../ui/FloatingTooltip';

interface QBartonCoherenceChartProps {
  rows: NormalizedRow[];
  issues: ValidationIssue[];
  darkMode: boolean;
}

export function QBartonCoherenceChart({ rows, issues, darkMode }: QBartonCoherenceChartProps) {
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
    for (const i of issues) m.set(i.rowId, i);
    return m;
  }, [issues]);

  const points = useMemo(() => {
    const out: {
      row: NormalizedRow;
      q: number;
      qCalc: number | null;
      logQ: number;
      rmr89: number | null;
      expectedB89: number;
      expectedBarton: number;
      hasError: boolean;
      issue?: ValidationIssue;
    }[] = [];

    for (const r of rows) {
      const rqdQ = r.rqdQBarton ?? (r.rqdPct !== null ? expectedRqdQ(r.rqdPct) : null);
      const qCalc =
        rqdQ !== null && r.jn && r.jr && r.ja && r.jw && r.srf
          ? computeQBarton(rqdQ, r.jn, r.jr, r.ja, r.jw, r.srf)
          : null;
      const q = r.qBarton ?? qCalc;
      if (q === null || q <= 0) continue;
      const iss = issueByRow.get(r.rowId);
      out.push({
        row: r,
        q,
        qCalc,
        logQ: Math.max(-3, Math.min(3, Math.log10(q))),
        rmr89: r.rmr89,
        expectedB89: rmrFromQ_Bieniawski(q),
        expectedBarton: rmrFromQ_Barton(q),
        hasError: iss ? iss.severity !== 'ok' : false,
        issue: iss,
      });
    }
    return out;
  }, [rows, issueByRow]);

  const pal = darkMode
    ? {
        bg: '#08121A',
        grid: '#16303D',
        axis: '#3B6475',
        text: '#E6F0EE',
        muted: '#94A3B8',
        b89Curve: '#2DD4BF',
        bartonCurve: '#38BDF8',
        ok: '#10B981',
        err: '#FB7185',
      }
    : {
        bg: '#FFFFFF',
        grid: '#E2EFEC',
        axis: '#64748B',
        text: '#0F172A',
        muted: '#475569',
        b89Curve: '#047857',
        bartonCurve: '#0284C7',
        ok: '#059669',
        err: '#E11D48',
      };

  const renderSvg = (isModal: boolean) => {
    const W = 920;
    const H = 430;
    const pad = { l: 64, r: 28, t: 28, b: 56 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const sx = (logQ: number) => pad.l + ((Math.max(-3, Math.min(3, logQ)) + 3) / 6) * pw;
    const sy = (rmr: number) => pad.t + ph - (Math.max(0, Math.min(100, rmr)) / 100) * ph;

    const xTicks = [-3, -2, -1, 0, 1, 2, 3];
    const yTicks = [0, 20, 40, 60, 80, 100];

    const pathB89 = Array.from({ length: 91 }, (_, i) => {
      const lq = -3 + (i / 90) * 6;
      const q = Math.pow(10, lq);
      return `${i === 0 ? 'M' : 'L'}${sx(lq).toFixed(2)},${sy(rmrFromQ_Bieniawski(q)).toFixed(2)}`;
    }).join('');

    const pathBarton = Array.from({ length: 91 }, (_, i) => {
      const lq = -3 + (i / 90) * 6;
      const q = Math.pow(10, lq);
      return `${i === 0 ? 'M' : 'L'}${sx(lq).toFixed(2)},${sy(rmrFromQ_Barton(q)).toFixed(2)}`;
    }).join('');

    return (
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full select-none ${isModal ? 'h-[62vh]' : 'h-[370px]'}`}
          role="img"
          aria-label="Coherencia Q de Barton versus RMR 89"
          onMouseLeave={() => setHover(null)}
        >
          <rect x={0} y={0} width={W} height={H} fill={pal.bg} rx={12} />

          {xTicks.map((t) => (
            <g key={`x-${t}`}>
              <line x1={sx(t)} y1={pad.t} x2={sx(t)} y2={H - pad.b} stroke={pal.grid} strokeDasharray="3 4" />
              <text x={sx(t)} y={H - pad.b + 18} textAnchor="middle" fill={pal.muted} fontSize="11" fontFamily="monospace">
                {Math.pow(10, t) >= 1 ? Math.pow(10, t) : Math.pow(10, t).toString()}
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

          <path d={pathB89} fill="none" stroke={pal.b89Curve} strokeWidth="2.6" />
          <path d={pathBarton} fill="none" stroke={pal.bartonCurve} strokeWidth="2.4" strokeDasharray="6 4" />

          {points.map((pt) => {
            const yVal = pt.rmr89 ?? pt.expectedB89;
            const isHighlighted = pt.row.rowId === highlightedRowId || pt.row.rowId === selectedRowId;
            const fill = pt.hasError ? pal.err : pal.ok;
            return (
              <circle
                key={`q-${pt.row.rowId}`}
                cx={sx(pt.logQ)}
                cy={sy(yVal)}
                r={isHighlighted ? 7.2 : pt.hasError ? 5 : 4}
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
                      { label: 'Q registrado', value: `${pt.q.toFixed(3)} (${classifyQBarton(pt.q)})` },
                      { label: 'Q fórmula', value: pt.qCalc !== null ? pt.qCalc.toFixed(3) : '—', tone: 'cyan' },
                      {
                        label: "RMR'89",
                        value: pt.rmr89 !== null ? `${pt.rmr89.toFixed(1)}` : `${pt.expectedB89.toFixed(1)} (est.)`,
                      },
                      { label: '9·ln(Q)+44 / 15·log(Q)+50', value: `${pt.expectedB89.toFixed(1)} / ${pt.expectedBarton.toFixed(1)}` },
                      {
                        label: 'Auditoría',
                        value: pt.issue?.summary ?? 'OK',
                        tone: pt.hasError ? 'rose' : 'emerald',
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
            Índice Q de Barton (escala logarítmica 0.001 – 1000)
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
            RMR’89 (observado / correlacionado)
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5" style={{ backgroundColor: pal.b89Curve }} />
            Bieniawski (RMR = 9·ln(Q) + 44)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed" style={{ borderColor: pal.bartonCurve }} />
            Barton (RMR = 15·log₁₀(Q) + 50)
          </span>
        </div>

        <FloatingTooltip hover={hover} darkMode={darkMode} />
      </div>
    );
  };

  return (
    <ExpandableChartCard
      title="Coherencia Q de Barton vs RMR’89 y Fórmula (RQD_Q/Jn)·(Jr/Ja)·(Jw/SRF)"
      subtitle={`${points.length} corridas evaluadas con parámetros Q de Barton`}
      darkMode={darkMode}
    >
      {renderSvg}
    </ExpandableChartCard>
  );
}
