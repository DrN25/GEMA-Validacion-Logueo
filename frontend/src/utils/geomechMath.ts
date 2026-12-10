import type { BandStatus } from '../types/validation';

// ============================================================================
// 1. CUBIC SPLINE NATURAL (RQD Chart B — paridad exacta con GEMA-Mapeo)
// ============================================================================
export class CubicSpline {
  private readonly x: number[];
  private readonly a: number[];
  private readonly b: number[];
  private readonly c: number[];
  private readonly d: number[];

  constructor(x: number[], y: number[]) {
    const n = x.length - 1;
    this.x = x;
    this.a = [...y];
    this.b = new Array(n).fill(0);
    this.c = new Array(n + 1).fill(0);
    this.d = new Array(n).fill(0);

    const h = new Array<number>(n);
    for (let i = 0; i < n; i++) h[i] = x[i + 1] - x[i];

    const alpha = new Array<number>(n).fill(0);
    for (let i = 1; i < n; i++) {
      alpha[i] = (3 / h[i]) * (this.a[i + 1] - this.a[i]) - (3 / h[i - 1]) * (this.a[i] - this.a[i - 1]);
    }

    const l = new Array<number>(n + 1).fill(0);
    const mu = new Array<number>(n + 1).fill(0);
    const z = new Array<number>(n + 1).fill(0);
    l[0] = 1;

    for (let i = 1; i < n; i++) {
      l[i] = 2 * (x[i + 1] - x[i - 1]) - h[i - 1] * mu[i - 1];
      mu[i] = h[i] / l[i];
      z[i] = (alpha[i] - h[i - 1] * z[i - 1]) / l[i];
    }

    l[n] = 1;
    for (let j = n - 1; j >= 0; j--) {
      this.c[j] = z[j] - mu[j] * this.c[j + 1];
      this.b[j] = (this.a[j + 1] - this.a[j]) / h[j] - (h[j] * (this.c[j + 1] + 2 * this.c[j])) / 3;
      this.d[j] = (this.c[j + 1] - this.c[j]) / (3 * h[j]);
    }
  }

  interpolate(val: number): number {
    const n = this.x.length - 1;
    if (val <= this.x[0]) return this.a[0];
    if (val >= this.x[n]) return this.a[n];

    let low = 0;
    let high = n;
    while (low < high - 1) {
      const mid = (low + high) >> 1;
      if (this.x[mid] <= val) low = mid;
      else high = mid;
    }
    const dx = val - this.x[low];
    return this.a[low] + this.b[low] * dx + this.c[low] * dx * dx + this.d[low] * dx * dx * dx;
  }
}

// ============================================================================
// 2. PCHIP MONÓTONO CÚBICO (Paridad con SciPy PchipInterpolator)
// ============================================================================
function edgeSlope(h0: number, h1: number, m0: number, m1: number): number {
  let d = ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1);
  if (Math.sign(d) !== Math.sign(m0)) {
    return 0;
  }
  if (Math.sign(m0) !== Math.sign(m1) && Math.abs(d) > Math.abs(3 * m0)) {
    d = 3 * m0;
  }
  return d;
}

export class Pchip {
  private readonly x: number[];
  private readonly y: number[];
  private readonly d: number[];

  constructor(x: number[], y: number[]) {
    this.x = x;
    this.y = y;
    const n = x.length;
    const h: number[] = [];
    const mk: number[] = [];

    for (let i = 0; i < n - 1; i++) {
      h.push(x[i + 1] - x[i]);
      mk.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    }

    const d = new Array<number>(n).fill(0);
    if (n === 2) {
      d[0] = mk[0];
      d[1] = mk[0];
    } else {
      for (let i = 1; i < n - 1; i++) {
        if (mk[i - 1] * mk[i] <= 0) {
          d[i] = 0;
        } else {
          const w1 = 2 * h[i] + h[i - 1];
          const w2 = h[i] + 2 * h[i - 1];
          d[i] = (w1 + w2) / (w1 / mk[i - 1] + w2 / mk[i]);
        }
      }
      d[0] = edgeSlope(h[0], h[1], mk[0], mk[1]);
      d[n - 1] = edgeSlope(h[n - 2], h[n - 3], mk[n - 2], mk[n - 3]);
    }
    this.d = d;
  }

  interpolate(val: number): number {
    const n = this.x.length;
    if (val <= this.x[0]) return this.y[0];
    if (val >= this.x[n - 1]) return this.y[n - 1];

    let low = 0;
    let high = n - 1;
    while (low < high - 1) {
      const mid = (low + high) >> 1;
      if (this.x[mid] <= val) low = mid;
      else high = mid;
    }
    const h = this.x[low + 1] - this.x[low];
    const t = (val - this.x[low]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * this.y[low] + h10 * h * this.d[low] + h01 * this.y[low + 1] + h11 * h * this.d[low + 1];
  }
}

// ============================================================================
// 3. RQD ÁBACO (CHART B — BIENIAWSKI '89)
// ============================================================================
export const RQD_ANCHORS_X = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
export const RQD_ANCHORS_Y = [
  3.0, 3.384, 3.873, 4.437, 5.068, 5.762, 6.511, 7.31, 8.154, 9.036, 9.953,
  10.899, 11.87, 12.861, 13.867, 14.886, 15.912, 16.944, 17.976, 19.007, 20.0,
];
const RQD_SPLINE = new CubicSpline(RQD_ANCHORS_X, RQD_ANCHORS_Y);

export function ratingDiscretoRqd(rqd: number): number {
  if (rqd < 25) return 3;
  if (rqd <= 50) return 8;
  if (rqd <= 75) return 13;
  if (rqd <= 90) return 17;
  return 20;
}

export function ratingContinuoRqd(rqd: number): number {
  const clamped = Math.max(0, Math.min(100, rqd));
  return Math.round(Math.max(0, Math.min(20, RQD_SPLINE.interpolate(clamped))) * 100) / 100;
}

// ============================================================================
// 4. ESPACIAMIENTO TABLA DISCRETA (BIENIAWSKI '89)
// ============================================================================
export const SPACING_TABLE_89 = [
  { code: 'E', rangeLabel: '> 2000 mm (> 2.0 m)', minMm: 2000, maxMm: Infinity, rating: 20 },
  { code: 'D', rangeLabel: '600 – 2000 mm', minMm: 600, maxMm: 2000, rating: 15 },
  { code: 'C', rangeLabel: '200 – 600 mm', minMm: 200, maxMm: 600, rating: 10 },
  { code: 'B', rangeLabel: '60 – 200 mm', minMm: 60, maxMm: 200, rating: 8 },
  { code: 'A', rangeLabel: '< 60 mm', minMm: 0, maxMm: 60, rating: 5 },
] as const;

export function ratingDiscretoEspaciamiento89(spacingMm: number | null, code?: string | null): number | null {
  if (code) {
    const c = code.trim().toUpperCase().replace(/[^A-E]/g, '');
    const map: Record<string, number> = { A: 5, B: 8, C: 10, D: 15, E: 20 };
    if (c in map) return map[c];
  }
  if (spacingMm === null || !Number.isFinite(spacingMm)) return null;
  if (spacingMm > 2000) return 20;
  if (spacingMm >= 600) return 15;
  if (spacingMm >= 200) return 10;
  if (spacingMm >= 60) return 8;
  return 5;
}

// ============================================================================
// 5. RESISTENCIA UCS ÁBACO (CHART A — BIENIAWSKI '89 & ISRM R0-R6)
// ============================================================================
export const UCS_ANCHORS_X = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260];
export const UCS_ANCHORS_Y = [1, 3.0, 4.7, 6.3, 8.1, 9.5, 10.9, 12.0, 13.0, 13.6, 14.2, 14.6, 15.0, 15.0];
const UCS_PCHIP = new Pchip(UCS_ANCHORS_X, UCS_ANCHORS_Y);

export const ISRM_REPRESENTATIVE_UCS: Record<string, { ucs: number; rating: number; label: string }> = {
  'R0': { ucs: 0.5, rating: 0, label: 'R0 (<1 MPa)' },
  'R0.0': { ucs: 0.5, rating: 0, label: 'R0.0 (<1 MPa)' },
  'R0.5': { ucs: 0.8, rating: 0, label: 'R0.5 (~0.8 MPa)' },
  'R1': { ucs: 3.0, rating: 1, label: 'R1 (1–5 MPa)' },
  'R1.0': { ucs: 3.0, rating: 1, label: 'R1.0 (1–5 MPa)' },
  'R1.5': { ucs: 4.5, rating: 1, label: 'R1.5 (~4.5 MPa)' },
  'R2': { ucs: 15.0, rating: 2, label: 'R2 (5–25 MPa)' },
  'R2.0': { ucs: 15.0, rating: 2, label: 'R2.0 (5–25 MPa)' },
  'R2.5': { ucs: 22.0, rating: 3, label: 'R2.5 (~22 MPa)' },
  'R3': { ucs: 37.5, rating: 4, label: 'R3 (25–50 MPa)' },
  'R3.0': { ucs: 37.5, rating: 4, label: 'R3.0 (25–50 MPa)' },
  'R3.5': { ucs: 47.0, rating: 5, label: 'R3.5 (~47 MPa)' },
  'R4': { ucs: 75.0, rating: 7, label: 'R4 (50–100 MPa)' },
  'R4.0': { ucs: 75.0, rating: 7, label: 'R4.0 (50–100 MPa)' },
  'R4.5': { ucs: 95.0, rating: 9, label: 'R4.5 (~95 MPa)' },
  'R5': { ucs: 175.0, rating: 12, label: 'R5 (100–250 MPa)' },
  'R5.0': { ucs: 175.0, rating: 12, label: 'R5.0 (100–250 MPa)' },
  'R5.5': { ucs: 225.0, rating: 13, label: 'R5.5 (~225 MPa)' },
  'R6': { ucs: 260.0, rating: 15, label: 'R6 (>250 MPa)' },
  'R6.0': { ucs: 260.0, rating: 15, label: 'R6.0 (>250 MPa)' },
};

export function ucsFromCode(code: string | null): number | null {
  if (!code) return null;
  const key = code.trim().toUpperCase();
  if (key in ISRM_REPRESENTATIVE_UCS) return ISRM_REPRESENTATIVE_UCS[key].ucs;
  const m = key.match(/^R([0-6])/);
  if (m) return ISRM_REPRESENTATIVE_UCS[`R${m[1]}`]?.ucs ?? null;
  return null;
}

export function ratingDiscretoResistencia(ucs: number): number {
  if (ucs > 250) return 15;
  if (ucs > 100) return 12;
  if (ucs > 50) return 7;
  if (ucs > 25) return 4;
  if (ucs > 5) return 2;
  if (ucs > 1) return 1;
  return 0;
}

export function ratingContinuoResistencia(ucs: number): number {
  const clamped = Math.max(0, Math.min(260, ucs));
  return Math.round(Math.max(0, Math.min(15, UCS_PCHIP.interpolate(clamped))) * 100) / 100;
}

// ============================================================================
// 6. RQD vs ESPACIAMIENTO (CHART D — main.py PCHIP EN ln(x))
// ============================================================================
export const BIENIAWSKI_CURVES = {
  min: {
    name: 'Límite inferior',
    color: '#2563EB',
    points: [
      { x: 90, y: 0 },
      { x: 100, y: 8.35 },
      { x: 200, y: 59.11 },
      { x: 600, y: 95.36 },
      { x: 1650, y: 100 },
      { x: 2000, y: 100 },
    ],
  },
  mid: {
    name: 'Promedio',
    color: '#047857',
    points: [
      { x: 35.5, y: 0 },
      { x: 40, y: 3.4 },
      { x: 50, y: 11 },
      { x: 70, y: 26.25 },
      { x: 100, y: 47.9 },
      { x: 150, y: 69.1 },
      { x: 200, y: 80.76 },
      { x: 300, y: 91.38 },
      { x: 500, y: 98 },
      { x: 1000, y: 100 },
      { x: 2000, y: 100 },
    ],
  },
  max: {
    name: 'Límite superior',
    color: '#DC2626',
    points: [
      { x: 14, y: 0 },
      { x: 20, y: 6.57 },
      { x: 30, y: 16.87 },
      { x: 40, y: 27.17 },
      { x: 70, y: 56.66 },
      { x: 100, y: 74.17 },
      { x: 200, y: 92.59 },
      { x: 600, y: 99.78 },
      { x: 1000, y: 100 },
      { x: 2000, y: 100 },
    ],
  },
};

function makeLogPchip(points: { x: number; y: number }[]) {
  const lx = points.map((p) => Math.log(p.x));
  const ys = points.map((p) => p.y);
  const interp = new Pchip(lx, ys);
  const minX = points[0].x;
  const maxX = points[points.length - 1].x;
  return (spacingMm: number): number => {
    if (spacingMm <= minX) return points[0].y;
    if (spacingMm >= maxX) return points[points.length - 1].y;
    const raw = interp.interpolate(Math.log(spacingMm));
    return Math.max(0, Math.min(100, raw));
  };
}

export const evalBienMin = makeLogPchip(BIENIAWSKI_CURVES.min.points);
export const evalBienMid = makeLogPchip(BIENIAWSKI_CURVES.mid.points);
export const evalBienMax = makeLogPchip(BIENIAWSKI_CURVES.max.points);

export function evaluateBieniawskiBand(rqd: number, spacingMm: number): {
  status: BandStatus;
  minRqd: number;
  midRqd: number;
  maxRqd: number;
  delta: number;
} {
  const minRqd = evalBienMin(spacingMm);
  const midRqd = evalBienMid(spacingMm);
  const maxRqd = evalBienMax(spacingMm);

  const tol = 0.05;
  if (rqd > maxRqd + tol) {
    return { status: 'sobre', minRqd, midRqd, maxRqd, delta: rqd - maxRqd };
  }
  if (rqd < minRqd - tol) {
    return { status: 'bajo', minRqd, midRqd, maxRqd, delta: rqd - minRqd };
  }
  return { status: 'dentro', minRqd, midRqd, maxRqd, delta: rqd - midRqd };
}

// ============================================================================
// 7. BOXPLOTS DE TUKEY EN 12 INTERVALOS LOGARÍTMICOS (Paridad exacta main.py)
// ============================================================================
export interface LogBoxplotBin {
  index: number;
  startX: number;
  endX: number;
  centerX: number;
  count: number;
  q1: number;
  median: number;
  q3: number;
  whisLo: number;
  whisHi: number;
}

function numpyQuantile(sorted: number[], q: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return sorted[0];
  const pos = (n - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (pos - lo) * (sorted[hi] - sorted[lo]);
}

export function computeLogDomain(xs: number[]): { xMin: number; xMax: number } {
  if (!xs.length) return { xMin: 10, xMax: 2000 };
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const x of xs) {
    if (x > 0) {
      if (x < minVal) minVal = x;
      if (x > maxVal) maxVal = x;
    }
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return { xMin: 10, xMax: 2000 };

  let xMin = 10;
  if (minVal < 10) {
    const niceMin = [10, 5, 2, 1];
    xMin = niceMin.find((v) => v <= minVal * 0.95) ?? Math.pow(10, Math.floor(Math.log10(minVal)));
  }

  let xMax = 2000;
  if (maxVal > 2000) {
    const niceMax = [2500, 3000, 4000, 5000, 7500, 10000];
    xMax = niceMax.find((v) => v >= maxVal * 1.05) ?? Math.ceil(maxVal / 1000) * 1000;
  }

  return { xMin, xMax };
}

export function computeLogBoxplots(points: { x: number; y: number }[], minCount = 5): LogBoxplotBin[] {
  if (!points.length) return [];
  const { xMin, xMax } = computeLogDomain(points.map((p) => p.x));
  const ratio = Math.pow(xMax / xMin, 1 / 12);
  const edges = Array.from({ length: 13 }, (_, i) => xMin * Math.pow(ratio, i));
  const bins: LogBoxplotBin[] = [];

  for (let i = 0; i < 12; i++) {
    const startX = edges[i];
    const endX = edges[i + 1];
    const vals = points
      .filter((p) => (i === 11 ? p.x >= startX && p.x <= endX : p.x >= startX && p.x < endX))
      .map((p) => p.y)
      .sort((a, b) => a - b);

    if (vals.length < minCount) continue;

    const q1 = numpyQuantile(vals, 0.25);
    const median = numpyQuantile(vals, 0.5);
    const q3 = numpyQuantile(vals, 0.75);
    const iqr = q3 - q1;
    const inside = vals.filter((v) => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);

    bins.push({
      index: i,
      startX,
      endX,
      centerX: Math.sqrt(startX * endX),
      count: vals.length,
      q1,
      median,
      q3,
      whisLo: inside.length ? inside[0] : vals[0],
      whisHi: inside.length ? inside[inside.length - 1] : vals[vals.length - 1],
    });
  }

  return bins;
}

// ============================================================================
// 8. PRIEST & HUDSON (FF/1m vs RQD%)
// ============================================================================
export const LAMBDA_CTRL_MIN = [
  { x: 0, y: 57.14 }, { x: 1.25, y: 56.75 }, { x: 2.5, y: 55.58 }, { x: 5, y: 51.98 },
  { x: 10, y: 42.08 }, { x: 15, y: 31.92 }, { x: 20, y: 23.09 }, { x: 25, y: 16.48 },
  { x: 30, y: 11.34 }, { x: 35, y: 7.66 }, { x: 40, y: 5.23 },
];

export const LAMBDA_CTRL_MAX = [
  { x: 7.5, y: 95.24 }, { x: 10, y: 84.43 }, { x: 15, y: 63.58 }, { x: 20, y: 46.42 },
  { x: 25, y: 33.06 }, { x: 30, y: 22.91 }, { x: 35, y: 15.6 }, { x: 40, y: 10.37 },
];

export function phTeorico(ff: number): number {
  if (ff <= 0) return 100;
  return Math.min(100, 100 * Math.exp(-0.1 * ff) * (0.1 * ff + 1));
}

export function interpolateLinearCtrl(pts: { x: number; y: number }[], targetX: number): number {
  if (targetX <= pts[0].x) return pts[0].y;
  if (targetX >= pts[pts.length - 1].x) return pts[pts.length - 1].y;
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    if (targetX >= p1.x && targetX <= p2.x) {
      const t = (targetX - p1.x) / (p2.x - p1.x);
      return p1.y + t * (p2.y - p1.y);
    }
  }
  return 0;
}

export function evaluatePriestHudson(rqd: number, ff: number): {
  status: BandStatus;
  theoretical: number;
  minRqd: number;
  maxRqd: number;
  delta: number;
} {
  const theoretical = phTeorico(ff);
  const minRqd = ff > 40 ? 0 : interpolateLinearCtrl(LAMBDA_CTRL_MIN, ff);
  const maxRqd = ff < 7.5 ? 100 : ff > 40 ? 10.37 : interpolateLinearCtrl(LAMBDA_CTRL_MAX, ff);

  if (rqd > maxRqd + 0.05) {
    return { status: 'sobre', theoretical, minRqd, maxRqd, delta: rqd - maxRqd };
  }
  if (rqd < minRqd - 0.05) {
    return { status: 'bajo', theoretical, minRqd, maxRqd, delta: rqd - minRqd };
  }
  return { status: 'dentro', theoretical, minRqd, maxRqd, delta: rqd - theoretical };
}

// ============================================================================
// 9. Q DE BARTON (1974) + CORRELACIONES Q <-> RMR
// ============================================================================
export function expectedRqdQ(rqdPct: number): number {
  return rqdPct <= 10 ? 10 : rqdPct;
}

export function computeQBarton(
  rqdQ: number,
  jn: number,
  jr: number,
  ja: number,
  jw: number,
  srf: number,
): number | null {
  if (jn <= 0 || ja <= 0 || srf <= 0) return null;
  const q = (rqdQ / jn) * (jr / ja) * (jw / srf);
  return Number.isFinite(q) ? q : null;
}

export function rmrFromQ_Bieniawski(q: number): number {
  return Math.max(0, Math.min(100, 9 * Math.log(Math.max(q, 1e-4)) + 44));
}

export function rmrFromQ_Barton(q: number): number {
  return Math.max(0, Math.min(100, 15 * Math.log10(Math.max(q, 1e-4)) + 50));
}

export function classifyQBarton(q: number): string {
  if (q >= 400) return 'Excepcionalmente buena';
  if (q >= 100) return 'Extremadamente buena';
  if (q >= 40) return 'Muy buena';
  if (q >= 10) return 'Buena';
  if (q >= 4) return 'Regular';
  if (q >= 1) return 'Mala';
  if (q >= 0.1) return 'Muy mala';
  if (q >= 0.01) return 'Extremadamente mala';
  return 'Excepcionalmente mala';
}
