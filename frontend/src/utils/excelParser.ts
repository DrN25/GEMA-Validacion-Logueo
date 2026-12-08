import * as XLSX from 'xlsx';
import type {
  NormalizedRow,
  ParsedWorkbook,
  SectionDataset,
  SectionId,
  ValidationIssue,
  ValidationSeverity,
} from '../types/validation';
import { SECTIONS, SECTION_MAP } from '../config/sections';
import {
  classifyQBarton,
  computeQBarton,
  evaluateBieniawskiBand,
  evaluatePriestHudson,
  expectedRqdQ,
  ratingContinuoResistencia,
  ratingContinuoRqd,
  ratingDiscretoEspaciamiento89,
  ratingDiscretoResistencia,
  ratingDiscretoRqd,
  rmrFromQ_Bieniawski,
  ucsFromCode,
} from './geomechMath';

function normText(v: unknown): string {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function cleanStr(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  if (s === '-' || s === '—' || /^#(VALUE|DIV\/0|N\/A|REF|NAME)\!?$/i.test(s)) return '';
  return s;
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || typeof v === 'boolean') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim();
  if (!s || s === '-' || /^#(VALUE|DIV\/0|N\/A|REF|NAME)\!?$/i.test(s)) return null;
  const parsed = Number(s.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function cleanPct(v: number | null): number | null {
  if (v === null) return null;
  if (Math.abs(v - 100) < 1e-6) return 100;
  if (Math.abs(v) < 1e-6) return 0;
  return Math.round(v * 1000) / 1000;
}

function makeEmptyRow(rowId: number, excelRow: number): NormalizedRow {
  return {
    rowId,
    excelRow,
    sondaje: 'S/D',
    corrida: String(rowId),
    desde: null,
    hasta: null,
    profMedia: null,
    litologia: '',
    avanceM: null,
    recM: null,
    recPct: null,
    longRqdM: null,
    longRocaFractM: null,
    fracNaturales: null,
    fracTotales: null,
    fracBuzLt30: null,
    fracBuz30_60: null,
    fracBuzGt60: null,
    ffPerM: null,
    rqdPct: null,
    rqdRating76: null,
    rqdRating89: null,
    spacingMm: null,
    spacingCode: null,
    spacingRating76: null,
    spacingRating89: null,
    ucsMpa: null,
    resistenciaCode: null,
    resRating76: null,
    resRating89: null,
    aberturaRating76: null,
    aberturaRating89: null,
    rugosidadRating76: null,
    rugosidadRating89: null,
    rellenoClass: null,
    rellenoRating76: null,
    rellenoRating89: null,
    intemperismoRating76: null,
    intemperismoRating89: null,
    condJuntas76: null,
    condJuntas89: null,
    rmr76: null,
    rmr89: null,
    rqdQBarton: null,
    jn: null,
    jr: null,
    ja: null,
    jw: null,
    srf: null,
    qBarton: null,
    clasifQ: null,
    excluded: false,
    exclusionReason: null,
  };
}

function sheetRows(ws: XLSX.WorkSheet): unknown[][] {
  return XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null });
}

function findSheetByNorm(wb: XLSX.WorkBook, targetNorm: string): string | null {
  for (const name of wb.SheetNames) {
    if (normText(name) === targetNorm) return name;
  }
  for (const name of wb.SheetNames) {
    if (normText(name).includes(targetNorm)) return name;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. PARSER AMPHOS 21 ("Logueo geotécnico")
// ---------------------------------------------------------------------------
function parseAmphos21Sheet(wb: XLSX.WorkBook, fileName: string, sheetName: string): ParsedWorkbook {
  const aoa = sheetRows(wb.Sheets[sheetName]);
  let headerRowIdx = 12; // default row 13 (0-based 12)
  for (let r = 8; r <= Math.min(18, aoa.length - 1); r++) {
    const rowNorms = (aoa[r] || []).map(normText);
    if (rowNorms.includes('jn') && rowNorms.includes('jr') && rowNorms.includes('ja')) {
      headerRowIdx = r;
      break;
    }
  }

  // Find Sondaje ID in metadata rows above headerRowIdx
  let defaultSondaje = fileName.replace(/\.[^.]+$/, '').split('_')[0] || 'SONDAJE';
  for (let r = 0; r < headerRowIdx; r++) {
    const row = aoa[r] || [];
    for (let c = 0; c < row.length; c++) {
      if (normText(row[c]).includes('id sondaje')) {
        for (let rr = r; rr <= Math.min(r + 3, headerRowIdx - 1); rr++) {
          for (let cc = c; cc <= Math.min(c + 3, (aoa[rr] || []).length - 1); cc++) {
            const cand = cleanStr(aoa[rr]?.[cc]);
            if (cand && !normText(cand).includes('sondaje') && /[a-z0-9]/i.test(cand) && cand.length >= 4) {
              defaultSondaje = cand;
            }
          }
        }
      }
    }
  }

  const rTop = aoa[Math.max(0, headerRowIdx - 1)] || [];
  const rMid = aoa[headerRowIdx] || [];
  const rSub = aoa[Math.min(aoa.length - 1, headerRowIdx + 1)] || [];

  const maxCols = Math.max(rTop.length, rMid.length, rSub.length);
  const findCol = (matcher: (top: string, mid: string, sub: string, colIdx: number) => boolean): number => {
    for (let c = 0; c < maxCols; c++) {
      if (matcher(normText(rTop[c]), normText(rMid[c]), normText(rSub[c]), c)) return c;
    }
    return -1;
  };

  const colCorrida = findCol((t) => t.includes('no de corrida') || t === 'corrida');
  const colDesde = findCol((_t, m) => m === 'desde');
  const colHasta = findCol((_t, m) => m === 'hasta');
  const colLito = findCol((t) => t.includes('litologia'));
  const colAvance = findCol((_t, m) => m.includes('longitud de avance'));
  const colTcr = findCol((_t, m) => m.includes('core recuperado') || m.includes('(tcr)'));
  const colRecPct = findCol((_t, m) => m === 'recuperacion');
  const colLongRqd = findCol((_t, m) => m.includes('core >10 cm') || m.includes('(rqd)'));
  const colFracNat = findCol((_t, m) => m.includes('fracturas naturales'));
  const colRqdPct = findCol((t, _m, s) => t === 'rqd' && s === '(%)');
  const colEspCode = findCol((t, _m, s) => t === 'espaciamiento' && s === 'codigo');
  const colResCode = findCol((t, _m, s) => t === 'resistencia' && s === 'codigo');
  const colRqdRmr = findCol((t) => t.includes('rqd (valor rmr)'));
  const colResRmr = findCol((t) => t.includes('resistencia (valor rmr)'));
  const colEspRmr = findCol((t) => t.includes('espaciamiento (valor rmr)'));
  const colRmr89 = findCol((t) => t.includes('rmr') && t.includes('1989'));
  const colRqdQ = findCol((t) => t.includes('rqd (q barton)'));
  const colJn = findCol((_t, m) => m === 'jn');
  const colJr = findCol((_t, m) => m === 'jr');
  const colJa = findCol((_t, m) => m === 'ja');
  const colJw = findCol((_t, m) => m === 'jw');
  const colSrf = findCol((_t, m) => m === 'srf');
  const colQ = findCol((t) => t === 'q barton');
  const colClasifQ = findCol((t, _m, _s, c) => t.includes('clasificacion del macizo rocoso') && c > (colQ >= 0 ? colQ : 38));
  const colEspMm = findCol((_t, _m, s) => s.includes('espaci (mm)'));
  const colEspCm = findCol((_t, _m, s) => s.includes('espaci (cm)'));
  const colEspM = findCol((_t, _m, s) => s.includes('espacia (m)'));

  const dataStart = headerRowIdx + 2;
  const rows: NormalizedRow[] = [];

  for (let r = dataStart; r < aoa.length; r++) {
    const raw = aoa[r] || [];
    const corridaRaw = colCorrida >= 0 ? cleanStr(raw[colCorrida]) : '';
    const desde = colDesde >= 0 ? toNum(raw[colDesde]) : null;
    const hasta = colHasta >= 0 ? toNum(raw[colHasta]) : null;
    const rqd = cleanPct(colRqdPct >= 0 ? toNum(raw[colRqdPct]) : null);
    const av = colAvance >= 0 ? toNum(raw[colAvance]) : null;

    if (!corridaRaw && desde === null && hasta === null && rqd === null) continue;
    // Skip reference lookup tables far right when corrida isn't numeric/valid
    if (desde === null && hasta === null && av === null) continue;

    const item = makeEmptyRow(rows.length + 1, r + 1);
    item.sondaje = defaultSondaje;
    item.corrida = corridaRaw || String(rows.length + 1);
    item.desde = desde;
    item.hasta = hasta;
    item.profMedia = desde !== null && hasta !== null ? (desde + hasta) / 2 : hasta ?? desde;
    item.litologia = colLito >= 0 ? cleanStr(raw[colLito]) : '';
    item.avanceM = av;
    item.recM = colTcr >= 0 ? toNum(raw[colTcr]) : null;
    item.recPct = cleanPct(colRecPct >= 0 ? toNum(raw[colRecPct]) : null);
    item.longRqdM = colLongRqd >= 0 ? toNum(raw[colLongRqd]) : null;
    item.fracNaturales = colFracNat >= 0 ? toNum(raw[colFracNat]) : null;
    if (item.fracNaturales !== null && item.avanceM !== null && item.avanceM > 0) {
      item.ffPerM = Math.round((item.fracNaturales / item.avanceM) * 100) / 100;
    }
    item.rqdPct = rqd;
    item.spacingCode = colEspCode >= 0 ? cleanStr(raw[colEspCode]) || null : null;
    item.resistenciaCode = colResCode >= 0 ? cleanStr(raw[colResCode]) || null : null;
    item.ucsMpa = ucsFromCode(item.resistenciaCode);
    item.rqdRating89 = colRqdRmr >= 0 ? toNum(raw[colRqdRmr]) : null;
    item.resRating89 = colResRmr >= 0 ? toNum(raw[colResRmr]) : null;
    item.spacingRating89 = colEspRmr >= 0 ? toNum(raw[colEspRmr]) : null;
    item.rmr89 = colRmr89 >= 0 ? toNum(raw[colRmr89]) : null;

    const espMm = colEspMm >= 0 ? toNum(raw[colEspMm]) : null;
    const espCm = colEspCm >= 0 ? toNum(raw[colEspCm]) : null;
    const espM = colEspM >= 0 ? toNum(raw[colEspM]) : null;
    item.spacingMm = espMm ?? (espCm !== null ? espCm * 10 : espM !== null ? espM * 1000 : null);
    if (item.ffPerM === null && item.spacingMm !== null && item.spacingMm > 0) {
      item.ffPerM = Math.round((1000 / item.spacingMm) * 100) / 100;
    }

    item.rqdQBarton = cleanPct(colRqdQ >= 0 ? toNum(raw[colRqdQ]) : null);
    item.jn = colJn >= 0 ? toNum(raw[colJn]) : null;
    item.jr = colJr >= 0 ? toNum(raw[colJr]) : null;
    item.ja = colJa >= 0 ? toNum(raw[colJa]) : null;
    item.jw = colJw >= 0 ? toNum(raw[colJw]) : null;
    item.srf = colSrf >= 0 ? toNum(raw[colSrf]) : null;
    item.qBarton = colQ >= 0 ? toNum(raw[colQ]) : null;
    item.clasifQ = colClasifQ >= 0 ? cleanStr(raw[colClasifQ]) || null : null;

    rows.push(item);
  }

  return {
    fileName,
    sheetName,
    format: 'amphos21',
    totalRawRows: rows.length,
    excludedRowsCount: 0,
    presentColumns: detectPresentColumns(rows),
    rows,
  };
}

// ---------------------------------------------------------------------------
// 2. PARSER GEMA ("Validación_Logueo" + opcional "LGG")
// ---------------------------------------------------------------------------
function parseGemaValidacionSheet(wb: XLSX.WorkBook, fileName: string, sheetName: string): ParsedWorkbook {
  const aoa = sheetRows(wb.Sheets[sheetName]);
  const headers = (aoa[0] || []).map(normText);

  const idxRmr76 = headers.findIndex((h) => h === "rmr'76" || h === 'rmr76' || h === 'rmr 76');
  const idxRmr89 = headers.findIndex((h) => h === "rmr'89" || h === 'rmr89' || h === 'rmr 89');

  const findInRange = (name: string, minIdx: number, maxIdx: number): number => {
    for (let c = Math.max(0, minIdx); c <= Math.min(headers.length - 1, maxIdx); c++) {
      if (headers[c] === name || headers[c].includes(name)) return c;
    }
    return -1;
  };

  const baseEnd = idxRmr76 > 0 ? idxRmr76 : headers.length - 1;
  const colSondaje = findInRange('sondaje', 0, baseEnd);
  const colCorrida = findInRange('corrida', 0, baseEnd);
  const colLito1 = findInRange('lito 1', 0, baseEnd);
  const colLito2 = findInRange('lito 2', 0, baseEnd);
  const colLito3 = findInRange('lito 3', 0, baseEnd);
  const colDesde = findInRange('desde', 0, baseEnd);
  const colHasta = findInRange('hasta', 0, baseEnd);
  const colLongCorrida = findInRange('long. corrida', 0, baseEnd);
  const colRecM = findInRange('rec (m)', 0, baseEnd);
  const colRecPct = findInRange('rec (%)', 0, baseEnd);
  const colLongRqd = findInRange('rqd (m)', 0, baseEnd);
  const colRqdPct = findInRange('rqd (%)', 0, baseEnd);
  const colLongFract = findInRange('long. tramo fracturado', 0, baseEnd);
  const colFracNat = findInRange('fracturas naturales', 0, baseEnd);
  const colFracTot = findInRange('toral de fracturas', 0, baseEnd) >= 0
    ? findInRange('toral de fracturas', 0, baseEnd)
    : findInRange('total de fracturas', 0, baseEnd);
  const colFf = findInRange('ff/1m', 0, baseEnd);
  const colEspMm = findInRange('espaciamiento (mm)', 0, baseEnd);
  const colResCode = findInRange('resistencia', 0, baseEnd);
  const colClasifRell = findInRange('clasificacion relleno', 0, baseEnd);

  // Bloque RMR'76 (antes de idxRmr76)
  const r76Start = Math.max(0, (idxRmr76 > 0 ? idxRmr76 - 11 : 30));
  const colRes76 = idxRmr76 > 0 ? findInRange('resistencia', r76Start, idxRmr76) : -1;
  const colRqd76 = idxRmr76 > 0 ? findInRange('rqd', r76Start, idxRmr76) : -1;
  const colEsp76 = idxRmr76 > 0 ? findInRange('espaciamiento', r76Start, idxRmr76) : -1;
  const colRell76 = idxRmr76 > 0 ? findInRange('relleno', r76Start, idxRmr76) : -1;
  const colInt76 = idxRmr76 > 0 ? findInRange('intemperismo', r76Start, idxRmr76) : -1;
  const colCond76 = idxRmr76 > 0 ? findInRange('condicion de juntas', r76Start, idxRmr76) : -1;

  // Bloque RMR'89 (entre idxRmr76 e idxRmr89)
  const r89Start = idxRmr76 > 0 ? idxRmr76 + 1 : 44;
  const r89End = idxRmr89 > 0 ? idxRmr89 : headers.length - 1;
  const colRes89 = idxRmr89 > 0 ? findInRange('resistencia', r89Start, r89End) : -1;
  const colRqd89 = idxRmr89 > 0 ? findInRange('rqd', r89Start, r89End) : -1;
  const colEsp89 = idxRmr89 > 0 ? findInRange('espaciamiento', r89Start, r89End) : -1;
  const colRell89 = idxRmr89 > 0 ? findInRange('relleno', r89Start, r89End) : -1;
  const colInt89 = idxRmr89 > 0 ? findInRange('intemperismo', r89Start, r89End) : -1;
  const colCond89 = idxRmr89 > 0 ? findInRange('condicion de juntas', r89Start, r89End) : -1;

  // Optional LGG sheet enrichment (Buzamiento fracturas)
  const lggMap = new Map<string, { lt30: number | null; b30_60: number | null; gt60: number | null; sumNat: number | null }>();
  const lggSheet = findSheetByNorm(wb, 'lgg');
  if (lggSheet) {
    const lggRows = sheetRows(wb.Sheets[lggSheet]);
    const hIdx = lggRows.findIndex((r) => (r || []).some((c) => normText(c).includes('buz<30')));
    if (hIdx >= 0) {
      const lh = (lggRows[hIdx] || []).map(normText);
      const cA = lh.findIndex((h) => h === 'a:' || h === 'hasta');
      const cLt30 = lh.findIndex((h) => h.includes('buz<30'));
      const cMid = lh.findIndex((h) => h.includes('30') && h.includes('60'));
      const cGt60 = lh.findIndex((h) => h.includes('buz>60'));
      const cSum = lh.findIndex((h) => h.includes('fracturas naturales') && (h.includes('∑') || h.includes('sum') || h.includes('n')));
      for (let r = hIdx + 1; r < lggRows.length; r++) {
        const rr = lggRows[r] || [];
        const corrida = cleanStr(rr[0]);
        const hasta = cA >= 0 ? toNum(rr[cA]) : null;
        if (!corrida && hasta === null) continue;
        const key = `${corrida}|${hasta !== null ? hasta.toFixed(2) : ''}`;
        lggMap.set(key, {
          lt30: cLt30 >= 0 ? toNum(rr[cLt30]) : null,
          b30_60: cMid >= 0 ? toNum(rr[cMid]) : null,
          gt60: cGt60 >= 0 ? toNum(rr[cGt60]) : null,
          sumNat: cSum >= 0 ? toNum(rr[cSum]) : null,
        });
      }
    }
  }

  const rows: NormalizedRow[] = [];
  for (let r = 1; r < aoa.length; r++) {
    const raw = aoa[r] || [];
    const sondaje = colSondaje >= 0 ? cleanStr(raw[colSondaje]) : '';
    const hasta = colHasta >= 0 ? toNum(raw[colHasta]) : null;
    const rqd = cleanPct(colRqdPct >= 0 ? toNum(raw[colRqdPct]) : null);
    if (!sondaje && hasta === null && rqd === null) continue;

    const item = makeEmptyRow(rows.length + 1, r + 1);
    item.sondaje = sondaje || 'S/D';
    item.corrida = colCorrida >= 0 ? cleanStr(raw[colCorrida]) || String(rows.length + 1) : String(rows.length + 1);
    const l1 = colLito1 >= 0 ? cleanStr(raw[colLito1]) : '';
    const l2 = colLito2 >= 0 ? cleanStr(raw[colLito2]) : '';
    const l3 = colLito3 >= 0 ? cleanStr(raw[colLito3]) : '';
    item.litologia = [l1, l2, l3].filter(Boolean).join(' | ');
    item.desde = colDesde >= 0 ? toNum(raw[colDesde]) : null;
    item.hasta = hasta;
    item.profMedia = item.desde !== null && hasta !== null ? (item.desde + hasta) / 2 : hasta ?? item.desde;
    item.avanceM = colLongCorrida >= 0 ? toNum(raw[colLongCorrida]) : null;
    item.recM = colRecM >= 0 ? toNum(raw[colRecM]) : null;
    item.recPct = cleanPct(colRecPct >= 0 ? toNum(raw[colRecPct]) : null);
    item.longRqdM = colLongRqd >= 0 ? toNum(raw[colLongRqd]) : null;
    item.longRocaFractM = colLongFract >= 0 ? toNum(raw[colLongFract]) : null;
    item.fracNaturales = colFracNat >= 0 ? toNum(raw[colFracNat]) : null;
    item.fracTotales = colFracTot >= 0 ? toNum(raw[colFracTot]) : null;
    item.ffPerM = colFf >= 0 ? toNum(raw[colFf]) : null;
    item.rqdPct = rqd;
    item.spacingMm = colEspMm >= 0 ? toNum(raw[colEspMm]) : null;
    item.resistenciaCode = colResCode >= 0 ? cleanStr(raw[colResCode]) || null : null;
    item.ucsMpa = ucsFromCode(item.resistenciaCode);
    item.rellenoClass = colClasifRell >= 0 ? toNum(raw[colClasifRell]) : null;

    item.resRating76 = colRes76 >= 0 ? toNum(raw[colRes76]) : null;
    item.rqdRating76 = colRqd76 >= 0 ? toNum(raw[colRqd76]) : null;
    item.spacingRating76 = colEsp76 >= 0 ? toNum(raw[colEsp76]) : null;
    item.rellenoRating76 = colRell76 >= 0 ? toNum(raw[colRell76]) : null;
    item.intemperismoRating76 = colInt76 >= 0 ? toNum(raw[colInt76]) : null;
    item.condJuntas76 = colCond76 >= 0 ? toNum(raw[colCond76]) : null;
    item.rmr76 = idxRmr76 >= 0 ? toNum(raw[idxRmr76]) : null;

    item.resRating89 = colRes89 >= 0 ? toNum(raw[colRes89]) : null;
    item.rqdRating89 = colRqd89 >= 0 ? toNum(raw[colRqd89]) : null;
    item.spacingRating89 = colEsp89 >= 0 ? toNum(raw[colEsp89]) : null;
    item.rellenoRating89 = colRell89 >= 0 ? toNum(raw[colRell89]) : null;
    item.intemperismoRating89 = colInt89 >= 0 ? toNum(raw[colInt89]) : null;
    item.condJuntas89 = colCond89 >= 0 ? toNum(raw[colCond89]) : null;
    item.rmr89 = idxRmr89 >= 0 ? toNum(raw[idxRmr89]) : null;

    if (lggMap.size > 0 && hasta !== null) {
      const lgg = lggMap.get(`${item.corrida}|${hasta.toFixed(2)}`);
      if (lgg) {
        item.fracBuzLt30 = lgg.lt30;
        item.fracBuz30_60 = lgg.b30_60;
        item.fracBuzGt60 = lgg.gt60;
        if (item.fracNaturales === null) item.fracNaturales = lgg.sumNat;
      }
    }

    rows.push(item);
  }

  return {
    fileName,
    sheetName,
    format: 'gema-validacion',
    totalRawRows: rows.length,
    excludedRowsCount: 0,
    presentColumns: detectPresentColumns(rows),
    rows,
  };
}

// ---------------------------------------------------------------------------
// 3. PARSER TABULAR PLANO (CSV / XLSX de listas RQD, UCS, Barton, etc.)
// ---------------------------------------------------------------------------
function parseTabularSheet(wb: XLSX.WorkBook, fileName: string, sheetName: string): ParsedWorkbook {
  const aoa = sheetRows(wb.Sheets[sheetName]);
  let headerRowIdx = 0;
  for (let r = 0; r < Math.min(12, aoa.length); r++) {
    const joined = (aoa[r] || []).map(normText).join('|');
    if (
      joined.includes('espaciamiento') ||
      joined.includes('rqd') ||
      joined.includes('ucs') ||
      joined.includes('rmr') ||
      joined.includes('jn')
    ) {
      headerRowIdx = r;
      break;
    }
  }

  const hdrs = (aoa[headerRowIdx] || []).map(normText);
  const findCol = (aliases: string[], exactFirst = true): number => {
    if (exactFirst) {
      for (const al of aliases) {
        const idx = hdrs.findIndex((h) => h === al);
        if (idx >= 0) return idx;
      }
    }
    for (const al of aliases) {
      const idx = hdrs.findIndex((h) => h.includes(al));
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const cSondaje = findCol(['taladro', 'sondaje', 'holeid', 'hole_id', 'hole', 'celda']);
  const cCorrida = findCol(['corrida', 'id', 'muestra']);
  const cDesde = findCol(['desde_m', 'desde', 'from']);
  const cHasta = findCol(['hasta_m', 'hasta', 'to', 'profundidad']);
  const cLito = findCol(['litologia', 'lito1', 'lito_1', 'lito']);
  const cAvance = findCol(['longitud_avance_m', 'longitud de avance', 'avance']);
  const cTcr = findCol(['tcr_m', 'rec_m', 'rec (m)']);
  const cRecPct = findCol(['rec (%)', 'recuperacion']);
  const cLongRqd = findCol(['longitud_rqd_m', 'rqd (m)', 'rqd_m']);
  const cFracNat = findCol(['fracturas_naturales', 'fracturas naturales']);
  const cRqdPct = findCol(['rqd_pct_plot', 'rqd (%)', 'rqd_pct_original', 'rqd_pct', 'rqd']);
  const cRqdQ = findCol(['rqd (q barton)', 'rqd_q', 'rqd q barton', 'rqd_barton']);
  const cRqdRmr = findCol(['rqd (valor rmr)', 'rqd_rating', 'rating_rqd', 'valor rqd']);
  const cEspMm = findCol(['espaciamiento_mm', 'espaciamiento (mm)', 'espaci (mm)', 'spacing_mm']);
  const cEspCm = findCol(['espaciamiento_cm', 'espaciamiento (cm)', 'espaci (cm)']);
  const cEspM = findCol(['espaciamiento_m', 'espaciamiento (m)', 'espacia (m)']);
  const cEspCode = findCol(['codigo_espaciamiento', 'codigo espaciamiento', 'cod_espaciamiento']);
  const cEspRmr = findCol(['espaciamiento (valor rmr)', 'espaciamiento_rating', 'rating_espaciamiento']);
  const cFf = findCol(['frecuencia_fracturas_m-1', 'ff/1m', 'ff_per_m', 'frecuencia']);
  const cUcs = findCol(['ucs_mpa', 'ucs (mpa)', 'ucs_lab', 'ucs']);
  const cResCode = findCol(['resistencia', 'isrm']);
  const cResRmr = findCol(['resistencia (valor rmr)', 'r1_registrado', 'res_rating', 'rating_resistencia']);
  const cRmr76 = findCol(["rmr'76", 'rmr76', 'rmr_76']);
  const cRmr89 = findCol(["rmr'89", 'rmr89', 'rmr_89', 'rmr 1989']);
  const cJn = findCol(['jn']);
  const cJr = findCol(['jr']);
  const cJa = findCol(['ja']);
  const cJw = findCol(['jw']);
  const cSrf = findCol(['srf']);
  const cQ = findCol(['q barton', 'q_barton', 'q']);
  const cClasifQ = findCol(['clasificacion q', 'clasif_q']);
  const cEstado = findCol(['estado']);
  const cMotivo = findCol(['motivo_exclusion', 'motivo exclusion']);

  const rows: NormalizedRow[] = [];
  let excludedRowsCount = 0;

  for (let r = headerRowIdx + 1; r < aoa.length; r++) {
    const raw = aoa[r] || [];
    if (!raw.some((v) => v !== null && String(v).trim() !== '')) continue;

    const estado = cEstado >= 0 ? cleanStr(raw[cEstado]) : '';
    const motivo = cMotivo >= 0 ? cleanStr(raw[cMotivo]) : '';
    const isExcluded = /exclu|descart/i.test(estado) || motivo !== '';
    if (isExcluded) excludedRowsCount++;

    const item = makeEmptyRow(rows.length + 1, r + 1);
    item.sondaje = cSondaje >= 0 ? cleanStr(raw[cSondaje]) || 'S/D' : 'S/D';
    item.corrida = cCorrida >= 0 ? cleanStr(raw[cCorrida]) || String(rows.length + 1) : String(rows.length + 1);
    item.desde = cDesde >= 0 ? toNum(raw[cDesde]) : null;
    item.hasta = cHasta >= 0 ? toNum(raw[cHasta]) : null;
    item.profMedia = item.desde !== null && item.hasta !== null ? (item.desde + item.hasta) / 2 : item.hasta ?? item.desde;
    item.litologia = cLito >= 0 ? cleanStr(raw[cLito]) : '';
    item.avanceM = cAvance >= 0 ? toNum(raw[cAvance]) : null;
    item.recM = cTcr >= 0 ? toNum(raw[cTcr]) : null;
    item.recPct = cleanPct(cRecPct >= 0 ? toNum(raw[cRecPct]) : null);
    item.longRqdM = cLongRqd >= 0 ? toNum(raw[cLongRqd]) : null;
    item.fracNaturales = cFracNat >= 0 ? toNum(raw[cFracNat]) : null;
    item.rqdPct = cleanPct(cRqdPct >= 0 ? toNum(raw[cRqdPct]) : null);
    item.rqdQBarton = cleanPct(cRqdQ >= 0 ? toNum(raw[cRqdQ]) : null);
    item.rqdRating89 = cRqdRmr >= 0 ? toNum(raw[cRqdRmr]) : null;

    const mm = cEspMm >= 0 ? toNum(raw[cEspMm]) : null;
    const cm = cEspCm >= 0 ? toNum(raw[cEspCm]) : null;
    const m = cEspM >= 0 ? toNum(raw[cEspM]) : null;
    item.spacingMm = mm ?? (cm !== null ? cm * 10 : m !== null ? m * 1000 : null);
    item.spacingCode = cEspCode >= 0 ? cleanStr(raw[cEspCode]) || null : null;
    item.spacingRating89 = cEspRmr >= 0 ? toNum(raw[cEspRmr]) : null;

    item.ffPerM = cFf >= 0 ? toNum(raw[cFf]) : null;
    if (item.ffPerM === null && item.spacingMm !== null && item.spacingMm > 0) {
      item.ffPerM = Math.round((1000 / item.spacingMm) * 100) / 100;
    }

    item.ucsMpa = cUcs >= 0 ? toNum(raw[cUcs]) : null;
    item.resistenciaCode = cResCode >= 0 ? cleanStr(raw[cResCode]) || null : null;
    if (item.ucsMpa === null && item.resistenciaCode) {
      item.ucsMpa = ucsFromCode(item.resistenciaCode);
    }
    item.resRating89 = cResRmr >= 0 ? toNum(raw[cResRmr]) : null;
    item.rmr76 = cRmr76 >= 0 ? toNum(raw[cRmr76]) : null;
    item.rmr89 = cRmr89 >= 0 ? toNum(raw[cRmr89]) : null;

    item.jn = cJn >= 0 ? toNum(raw[cJn]) : null;
    item.jr = cJr >= 0 ? toNum(raw[cJr]) : null;
    item.ja = cJa >= 0 ? toNum(raw[cJa]) : null;
    item.jw = cJw >= 0 ? toNum(raw[cJw]) : null;
    item.srf = cSrf >= 0 ? toNum(raw[cSrf]) : null;
    item.qBarton = cQ >= 0 ? toNum(raw[cQ]) : null;
    item.clasifQ = cClasifQ >= 0 ? cleanStr(raw[cClasifQ]) || null : null;
    item.excluded = isExcluded;
    item.exclusionReason = motivo || (isExcluded ? estado : null);

    rows.push(item);
  }

  return {
    fileName,
    sheetName,
    format: 'tabular-csv',
    totalRawRows: rows.length,
    excludedRowsCount,
    presentColumns: detectPresentColumns(rows),
    rows,
  };
}

function detectPresentColumns(rows: NormalizedRow[]): string[] {
  const checks: [string, (r: NormalizedRow) => boolean][] = [
    ['Sondaje', (r) => r.sondaje !== 'S/D'],
    ['Corrida', (r) => r.corrida !== ''],
    ['Desde / Hasta (m)', (r) => r.hasta !== null || r.desde !== null],
    ['RQD (%)', (r) => r.rqdPct !== null],
    ['RQD (Valor RMR)', (r) => r.rqdRating89 !== null],
    ['Espaciamiento (mm)', (r) => r.spacingMm !== null],
    ['Espaciamiento (Código)', (r) => r.spacingCode !== null],
    ['Espaciamiento (Valor RMR)', (r) => r.spacingRating89 !== null],
    ['Frecuencia Fract. (m⁻¹)', (r) => r.ffPerM !== null],
    ['UCS / Resistencia', (r) => r.ucsMpa !== null || r.resistenciaCode !== null],
    ['Resistencia (Valor RMR)', (r) => r.resRating89 !== null],
    ["RMR'76", (r) => r.rmr76 !== null],
    ["RMR'89", (r) => r.rmr89 !== null],
    ['RQD (Q Barton)', (r) => r.rqdQBarton !== null],
    ['Jn / Jr / Ja / Jw / SRF', (r) => r.jn !== null && r.jr !== null && r.ja !== null],
    ['Q Barton', (r) => r.qBarton !== null],
  ];
  return checks.filter(([, fn]) => rows.some(fn)).map(([label]) => label);
}

export function parseSpreadsheetBuffer(buffer: ArrayBuffer, fileName: string): ParsedWorkbook {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  const amphosSheet = findSheetByNorm(wb, 'logueo geotecnico');
  if (amphosSheet) {
    return parseAmphos21Sheet(wb, fileName, amphosSheet);
  }
  const validSheet = findSheetByNorm(wb, 'validacion_logueo');
  if (validSheet) {
    return parseGemaValidacionSheet(wb, fileName, validSheet);
  }
  const preferredSheet = findSheetByNorm(wb, 'datos') || findSheetByNorm(wb, 'rqd') || wb.SheetNames[0];
  return parseTabularSheet(wb, fileName, preferredSheet);
}

// ---------------------------------------------------------------------------
// 4. VALIDADOR POR SECCIÓN (Solo exige & audita columnas de esa sección)
// ---------------------------------------------------------------------------
function depthText(r: NormalizedRow): string {
  if (r.desde !== null && r.hasta !== null) return `${r.desde.toFixed(2)}–${r.hasta.toFixed(2)}`;
  if (r.hasta !== null) return `${r.hasta.toFixed(2)}`;
  if (r.desde !== null) return `${r.desde.toFixed(2)}`;
  return '—';
}

function makeIssue(
  row: NormalizedRow,
  severity: ValidationSeverity,
  code: string,
  summary: string,
  detail: string,
  measuredLabel: string,
  expectedLabel: string,
  deltaLabel: string,
): ValidationIssue {
  return {
    rowId: row.rowId,
    excelRow: row.excelRow,
    sondaje: row.sondaje,
    corrida: row.corrida,
    profundidad: depthText(row),
    litologia: row.litologia || '—',
    severity,
    code,
    summary,
    detail,
    measuredLabel,
    expectedLabel,
    deltaLabel,
  };
}

export function evaluateSectionDataset(sectionId: SectionId, parsed: ParsedWorkbook): SectionDataset {
  const cfg = SECTION_MAP[sectionId];
  const activeRows = parsed.rows.filter((r) => !r.excluded);
  const issues: ValidationIssue[] = [];
  let validCount = 0;

  for (const row of activeRows) {
    if (sectionId === 'b89-rqd-abaco') {
      if (row.rqdPct === null) continue;
      validCount++;
      if (row.rqdPct < 0 || row.rqdPct > 100) {
        issues.push(
          makeIssue(row, 'error', 'RQD_FUERA_RANGO', 'RQD fuera de [0, 100]%', 'El porcentaje RQD debe estar entre 0% y 100%.', `${row.rqdPct.toFixed(1)}%`, '0% – 100%', 'Inválido'),
        );
        continue;
      }
      const disc = ratingDiscretoRqd(row.rqdPct);
      const cont = ratingContinuoRqd(row.rqdPct);
      if (row.rqdRating89 !== null) {
        const diffDisc = Math.abs(row.rqdRating89 - disc);
        const diffCont = Math.abs(row.rqdRating89 - cont);
        const minDiff = Math.min(diffDisc, diffCont);
        if (minDiff > 1.5) {
          issues.push(
            makeIssue(
              row,
              'error',
              'RQD_RATING_INCONSISTENTE',
              `Rating RQD registrado (${row.rqdRating89}) difiere de tabla (${disc}) y ábaco (${cont.toFixed(1)})`,
              'Verifica la fórmula o clasificación discreta Bieniawski 89 (ej. tramo 25–50% debe valer 8 pts, no 6).',
              `${row.rqdPct.toFixed(1)}% → ${row.rqdRating89} pts`,
              `Tabla ${disc} / Ábaco ${cont.toFixed(1)}`,
              `${(row.rqdRating89 - disc >= 0 ? '+' : '')}${(row.rqdRating89 - disc).toFixed(1)} pts`,
            ),
          );
        } else if (Math.abs(disc - cont) >= 2.5) {
          issues.push(
            makeIssue(
              row,
              'warning',
              'RQD_SALTO_DISCRETO',
              `Brecha discreta vs ábaco (${Math.abs(disc - cont).toFixed(1)} pts)`,
              'El valor está en un tramo donde la tabla discreta y la curva continua divergen significativamente.',
              `${row.rqdPct.toFixed(1)}% → Reg. ${row.rqdRating89}`,
              `Ábaco ${cont.toFixed(1)} / Tabla ${disc}`,
              `Δ ${Math.abs(disc - cont).toFixed(1)} pts`,
            ),
          );
        } else {
          issues.push(
            makeIssue(row, 'ok', 'CONFORME', 'Conforme con Ábaco / Tabla RQD', 'Rating alineado a Bieniawski 89.', `${row.rqdPct.toFixed(1)}% → ${row.rqdRating89} pts`, `Ábaco ${cont.toFixed(1)} / Tabla ${disc}`, '0.0 pts'),
          );
        }
      } else {
        const gap = Math.abs(disc - cont);
        issues.push(
          makeIssue(
            row,
            gap >= 2.5 ? 'warning' : 'ok',
            gap >= 2.5 ? 'RQD_SALTO_DISCRETO' : 'CONFORME',
            gap >= 2.5 ? `Diferencia Tabla vs Ábaco (${gap.toFixed(1)} pts)` : 'Curva Chart B evaluada',
            'Sin columna de Rating RQD registrado en el archivo; se compara curva discreta vs continua.',
            `${row.rqdPct.toFixed(1)}%`,
            `Ábaco ${cont.toFixed(1)} / Tabla ${disc}`,
            `Δ ${gap.toFixed(1)} pts`,
          ),
        );
      }
    } else if (sectionId === 'b89-espaciamiento-abaco') {
      if (row.spacingMm === null && !row.spacingCode) continue;
      validCount++;
      const expected = ratingDiscretoEspaciamiento89(row.spacingMm, row.spacingCode);
      const expectedFromMm = row.spacingMm !== null ? ratingDiscretoEspaciamiento89(row.spacingMm, null) : null;
      const expectedFromCode = row.spacingCode ? ratingDiscretoEspaciamiento89(null, row.spacingCode) : null;
      const mLabel = `${row.spacingMm !== null ? `${row.spacingMm} mm` : '—'}${row.spacingCode ? ` (${row.spacingCode})` : ''}${row.spacingRating89 !== null ? ` → ${row.spacingRating89} pts` : ''}`;

      if (expectedFromMm !== null && expectedFromCode !== null && expectedFromMm !== expectedFromCode) {
        issues.push(
          makeIssue(
            row,
            'error',
            'ESP_CODIGO_INCONSISTENTE',
            `Código ${row.spacingCode} (${expectedFromCode} pts) no coincide con ${row.spacingMm} mm (${expectedFromMm} pts)`,
            'El código de espaciamiento no corresponde al intervalo físico en milímetros.',
            mLabel,
            `${expectedFromMm} pts`,
            `${expectedFromCode - expectedFromMm} pts`,
          ),
        );
      } else if (row.spacingRating89 !== null && expected !== null && Math.abs(row.spacingRating89 - expected) > 0.5) {
        issues.push(
          makeIssue(
            row,
            'error',
            'ESP_RATING_INCONSISTENTE',
            `Rating registrado (${row.spacingRating89}) difiere de tabla (${expected})`,
            'El puntaje RMR’89 asignado a espaciamiento no coincide con Bieniawski 89.',
            mLabel,
            `${expected} pts`,
            `${(row.spacingRating89 - expected >= 0 ? '+' : '')}${(row.spacingRating89 - expected).toFixed(1)} pts`,
          ),
        );
      } else {
        issues.push(
          makeIssue(row, 'ok', 'CONFORME', 'Espaciamiento consistente con tabla', 'Sin discrepancias detectadas.', mLabel, `${expected ?? '—'} pts`, '0 pts'),
        );
      }
    } else if (sectionId === 'b89-resistencia-abaco') {
      if (row.ucsMpa === null) continue;
      validCount++;
      if (row.ucsMpa <= 0) {
        issues.push(makeIssue(row, 'error', 'UCS_INVALIDO', 'UCS <= 0 MPa', 'La resistencia uniaxial debe ser estrictamente positiva.', `${row.ucsMpa} MPa`, '> 0 MPa', 'Inválido'));
        continue;
      }
      const disc = ratingDiscretoResistencia(row.ucsMpa);
      const cont = ratingContinuoResistencia(row.ucsMpa);
      if (row.resRating89 !== null) {
        const minDiff = Math.min(Math.abs(row.resRating89 - disc), Math.abs(row.resRating89 - cont));
        if (minDiff > 1.5) {
          issues.push(
            makeIssue(
              row,
              'error',
              'RES_RATING_INCONSISTENTE',
              `Rating R1 (${row.resRating89}) difiere de Tabla (${disc}) y Ábaco (${cont.toFixed(1)})`,
              'Verifica la conversión entre UCS/clase ISRM y el puntaje R1.',
              `${row.resistenciaCode || `${row.ucsMpa} MPa`} → ${row.resRating89} pts`,
              `Ábaco ${cont.toFixed(1)} / Tabla ${disc}`,
              `${(row.resRating89 - disc >= 0 ? '+' : '')}${(row.resRating89 - disc).toFixed(1)} pts`,
            ),
          );
          continue;
        }
      }
      const nearLimit = [25, 50, 100, 250].find((lim) => Math.abs(row.ucsMpa! - lim) / lim <= 0.08);
      if (nearLimit !== undefined || Math.abs(disc - cont) >= 2.5) {
        issues.push(
          makeIssue(
            row,
            'warning',
            nearLimit ? 'FRONTERA_ISRM' : 'RES_SALTO_DISCRETO',
            nearLimit ? `UCS cercano a frontera crítica ${nearLimit} MPa` : `Desfase discreto vs ábaco (${Math.abs(disc - cont).toFixed(1)} pts)`,
            'Muestra en transición de clase ISRM donde tabla y curva continua presentan diferencia sensible.',
            `${row.resistenciaCode || `${row.ucsMpa.toFixed(1)} MPa`}`,
            `Ábaco ${cont.toFixed(1)} / Tabla ${disc}`,
            `Δ ${Math.abs(disc - cont).toFixed(1)} pts`,
          ),
        );
      } else {
        issues.push(
          makeIssue(row, 'ok', 'CONFORME', 'Resistencia alineada a Chart A', 'Sin desfase crítico.', `${row.resistenciaCode || `${row.ucsMpa.toFixed(1)} MPa`}`, `Ábaco ${cont.toFixed(1)} / Tabla ${disc}`, `Δ ${Math.abs(disc - cont).toFixed(1)} pts`),
        );
      }
    } else if (sectionId === 'b89-rqd-espaciamiento' || sectionId === 'b89-rqd-espaciamiento-boxplot') {
      if (row.rqdPct === null || row.spacingMm === null || row.spacingMm <= 0 || row.rqdPct < 0 || row.rqdPct > 100) continue;
      validCount++;
      const ev = evaluateBieniawskiBand(row.rqdPct, row.spacingMm);
      const ff = 1000 / row.spacingMm;
      if (ev.status !== 'dentro') {
        const sev: ValidationSeverity = Math.abs(ev.delta) >= 8 ? 'error' : 'warning';
        const label = ev.status === 'sobre' ? 'Sobre límite superior' : 'Bajo límite inferior';
        issues.push(
          makeIssue(
            row,
            sev,
            ev.status === 'sobre' ? 'SOBRE_BANDA' : 'BAJO_BANDA',
            `${label} (${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}%)`,
            `Con espaciamiento ${row.spacingMm.toFixed(1)} mm (FF ${ff.toFixed(1)} m⁻¹), la banda válida de Bieniawski es ${ev.minRqd.toFixed(1)}% – ${ev.maxRqd.toFixed(1)}%.`,
            `Esp ${row.spacingMm.toFixed(0)} mm · RQD ${row.rqdPct.toFixed(1)}%`,
            `${ev.minRqd.toFixed(1)}% – ${ev.maxRqd.toFixed(1)}%`,
            `${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}%`,
          ),
        );
      } else {
        issues.push(
          makeIssue(
            row,
            'ok',
            'DENTRO_BANDA',
            'Dentro de banda Bieniawski',
            'Relación RQD vs espaciamiento físicamente consistente.',
            `Esp ${row.spacingMm.toFixed(0)} mm · RQD ${row.rqdPct.toFixed(1)}%`,
            `${ev.minRqd.toFixed(1)}% – ${ev.maxRqd.toFixed(1)}%`,
            `${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}% vs prom.`,
          ),
        );
      }
    } else if (sectionId === 'b89-ff-rqd') {
      if (row.rqdPct === null || row.ffPerM === null || row.ffPerM < 0) continue;
      validCount++;
      const ev = evaluatePriestHudson(row.rqdPct, row.ffPerM);
      if (ev.status !== 'dentro') {
        const sev: ValidationSeverity = Math.abs(ev.delta) >= 8 ? 'error' : 'warning';
        issues.push(
          makeIssue(
            row,
            sev,
            ev.status === 'sobre' ? 'PH_SOBRE_BANDA' : 'PH_BAJO_BANDA',
            `Fuera de banda Priest & Hudson (${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}%)`,
            `Para FF = ${row.ffPerM.toFixed(2)} fract/m, teórico Priest-Hudson = ${ev.theoretical.toFixed(1)}% (banda ${ev.minRqd.toFixed(1)}% – ${ev.maxRqd.toFixed(1)}%).`,
            `FF ${row.ffPerM.toFixed(2)}/m · RQD ${row.rqdPct.toFixed(1)}%`,
            `Teór. ${ev.theoretical.toFixed(1)}% [${ev.minRqd.toFixed(0)}–${ev.maxRqd.toFixed(0)}%]`,
            `${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}%`,
          ),
        );
      } else {
        issues.push(
          makeIssue(
            row,
            'ok',
            'CONFORME',
            'Coherente con Priest & Hudson',
            'Relación frecuencia de fracturas vs RQD dentro de envolvente.',
            `FF ${row.ffPerM.toFixed(2)}/m · RQD ${row.rqdPct.toFixed(1)}%`,
            `Teór. ${ev.theoretical.toFixed(1)}%`,
            `${(row.rqdPct - ev.theoretical >= 0 ? '+' : '')}${(row.rqdPct - ev.theoretical).toFixed(1)}%`,
          ),
        );
      }
    } else if (sectionId === 'b89-rmr-correlacion') {
      if (row.rmr76 === null || row.rmr89 === null) continue;
      validCount++;
      const diff = row.rmr89 - row.rmr76;
      if (Math.abs(diff) > 12) {
        issues.push(
          makeIssue(
            row,
            'error',
            'RMR_DIVERGENCIA_ALTA',
            `Desfase RMR'89 vs RMR'76 de ${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pts`,
            'Diferencia superior a ±12 pts entre metodologías; revisar pesos de condición de juntas o agua.',
            `RMR76 ${row.rmr76} · RMR89 ${row.rmr89}`,
            '|Δ| ≤ 12 pts',
            `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pts`,
          ),
        );
      } else if (Math.abs(diff) > 7) {
        issues.push(
          makeIssue(
            row,
            'warning',
            'RMR_DIVERGENCIA_MOD',
            `Diferencia moderada (${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pts)`,
            'Separación entre 7 y 12 pts entre RMR’76 y RMR’89.',
            `RMR76 ${row.rmr76} · RMR89 ${row.rmr89}`,
            '|Δ| ≤ 7 pts',
            `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pts`,
          ),
        );
      } else {
        issues.push(
          makeIssue(row, 'ok', 'CONFORME', 'Correlación RMR consistente', 'Valores RMR’76 y RMR’89 alineados.', `RMR76 ${row.rmr76} · RMR89 ${row.rmr89}`, '1:1 (±7)', `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pts`),
        );
      }
    } else if (sectionId === 'b89-perfiles') {
      if (row.hasta === null && row.desde === null) continue;
      validCount++;
      const errs: string[] = [];
      if (row.recPct !== null && row.rqdPct !== null && row.rqdPct > row.recPct + 0.5) {
        errs.push(`RQD (${row.rqdPct.toFixed(1)}%) > Recuperación (${row.recPct.toFixed(1)}%)`);
      }
      if (row.recPct !== null && row.recPct > 105) {
        errs.push(`Recuperación anómala (${row.recPct.toFixed(1)}%)`);
      }
      if (row.longRqdM !== null && row.recM !== null && row.longRqdM > row.recM + 0.02) {
        errs.push(`Long. RQD (${row.longRqdM.toFixed(2)} m) > TCR (${row.recM.toFixed(2)} m)`);
      }
      if (errs.length > 0) {
        issues.push(
          makeIssue(
            row,
            'error',
            'PERFIL_INCONSISTENTE',
            errs[0],
            errs.join(' · '),
            `Rec ${row.recPct ?? '—'}% · RQD ${row.rqdPct ?? '—'}%`,
            'RQD ≤ Rec ≤ 100%',
            'Inconsistencia física',
          ),
        );
      } else {
        issues.push(
          makeIssue(
            row,
            'ok',
            'CONFORME',
            'Tramo consistente en perfil',
            'Sin inversiones RQD > REC ni excesos de longitud.',
            `Rec ${row.recPct?.toFixed(1) ?? '—'}% · RQD ${row.rqdPct?.toFixed(1) ?? '—'}%`,
            'Consistente',
            '0',
          ),
        );
      }
    } else if (sectionId === 'q-rqd-espaciamiento' || sectionId === 'q-rqd-espaciamiento-boxplot') {
      const rqdRaw = row.rqdPct;
      const rqdUsed = row.rqdQBarton ?? (rqdRaw !== null ? expectedRqdQ(rqdRaw) : null);
      if (rqdUsed === null || row.spacingMm === null || row.spacingMm <= 0) continue;
      validCount++;

      // Verificar regla del mínimo 10% para RQD (Q Barton)
      if (rqdUsed < 10 - 1e-6) {
        issues.push(
          makeIssue(
            row,
            'error',
            'RQD_Q_BAJO_10',
            `RQD (Q Barton) = ${rqdUsed.toFixed(1)}% viola el piso mínimo de 10%`,
            'Según Barton et al. (1974), todo RQD <= 10% debe tomar valor 10 para calcular Q.',
            `RQD_Q ${rqdUsed.toFixed(1)}% · Esp ${row.spacingMm.toFixed(0)} mm`,
            'RQD_Q ≥ 10%',
            `${(rqdUsed - 10).toFixed(1)}%`,
          ),
        );
        continue;
      }

      const ev = evaluateBieniawskiBand(rqdUsed, row.spacingMm);
      if (ev.status !== 'dentro') {
        const sev: ValidationSeverity = Math.abs(ev.delta) >= 8 ? 'error' : 'warning';
        issues.push(
          makeIssue(
            row,
            sev,
            ev.status === 'sobre' ? 'SOBRE_BANDA_Q' : 'BAJO_BANDA_Q',
            `RQD(Q) ${ev.status === 'sobre' ? 'sobre' : 'bajo'} banda (${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}%)`,
            `RQD (Q Barton) = ${rqdUsed.toFixed(1)}% con espaciamiento ${row.spacingMm.toFixed(0)} mm sale de [${ev.minRqd.toFixed(1)}% – ${ev.maxRqd.toFixed(1)}%].`,
            `Esp ${row.spacingMm.toFixed(0)} mm · RQD_Q ${rqdUsed.toFixed(1)}%`,
            `${ev.minRqd.toFixed(1)}% – ${ev.maxRqd.toFixed(1)}%`,
            `${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}%`,
          ),
        );
      } else {
        issues.push(
          makeIssue(
            row,
            'ok',
            'DENTRO_BANDA_Q',
            'RQD (Q Barton) dentro de banda',
            'Regla piso 10% y consistencia física con espaciamiento válidas.',
            `Esp ${row.spacingMm.toFixed(0)} mm · RQD_Q ${rqdUsed.toFixed(1)}%`,
            `${ev.minRqd.toFixed(1)}% – ${ev.maxRqd.toFixed(1)}%`,
            `${ev.delta >= 0 ? '+' : ''}${ev.delta.toFixed(1)}% vs prom.`,
          ),
        );
      }
    } else if (sectionId === 'q-coherencia') {
      const rqdQ = row.rqdQBarton ?? (row.rqdPct !== null ? expectedRqdQ(row.rqdPct) : null);
      if (rqdQ === null || row.jn === null || row.jr === null || row.ja === null || row.jw === null || row.srf === null) {
        continue;
      }
      validCount++;
      const qCalc = computeQBarton(rqdQ, row.jn, row.jr, row.ja, row.jw, row.srf);
      if (qCalc === null) {
        issues.push(
          makeIssue(row, 'error', 'Q_DIV_CERO', 'Parámetro divisor <= 0 (Jn, Ja o SRF)', 'No se puede calcular Q con Jn/Ja/SRF <= 0.', `Jn=${row.jn}, Ja=${row.ja}, SRF=${row.srf}`, '> 0', 'Inválido'),
        );
        continue;
      }
      if (rqdQ < 10 - 1e-6) {
        issues.push(
          makeIssue(row, 'error', 'RQD_Q_BAJO_10', `RQD(Q) = ${rqdQ.toFixed(1)}% menor al mínimo 10%`, 'En Q de Barton se usa mínimo 10%.', `RQD_Q ${rqdQ.toFixed(1)}%`, '≥ 10%', `${(rqdQ - 10).toFixed(1)}%`),
        );
        continue;
      }
      if (row.qBarton !== null && Math.abs(row.qBarton - qCalc) / Math.max(qCalc, 1e-4) > 0.05) {
        issues.push(
          makeIssue(
            row,
            'error',
            'Q_FORMULA_ERROR',
            `Q registrado (${row.qBarton.toFixed(2)}) ≠ Q calculado (${qCalc.toFixed(2)})`,
            'Discrepancia > 5% respecto a (RQD_Q/Jn)·(Jr/Ja)·(Jw/SRF).',
            `Q=${row.qBarton.toFixed(2)}`,
            `Q=${qCalc.toFixed(2)} (${classifyQBarton(qCalc)})`,
            `${(row.qBarton - qCalc >= 0 ? '+' : '')}${(row.qBarton - qCalc).toFixed(2)}`,
          ),
        );
        continue;
      }
      if (row.rmr89 !== null) {
        const expRmr = rmrFromQ_Bieniawski(qCalc);
        const diff = row.rmr89 - expRmr;
        if (Math.abs(diff) > 18) {
          issues.push(
            makeIssue(
              row,
              'warning',
              'Q_RMR_DESFASE',
              `RMR’89 (${row.rmr89}) se aparta de 9·ln(Q)+44 (${expRmr.toFixed(1)})`,
              'Correlación empírica Q vs RMR presenta desviación superior a ±18 pts.',
              `Q=${qCalc.toFixed(2)} · RMR=${row.rmr89}`,
              `RMR ≈ ${expRmr.toFixed(1)}`,
              `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pts`,
            ),
          );
          continue;
        }
      }
      issues.push(
        makeIssue(
          row,
          'ok',
          'CONFORME',
          `Q válido (${classifyQBarton(qCalc)})`,
          'Fórmula (RQD_Q/Jn)·(Jr/Ja)·(Jw/SRF) verificada.',
          `Q=${qCalc.toFixed(2)}${row.rmr89 !== null ? ` · RMR=${row.rmr89}` : ''}`,
          row.rmr89 !== null ? `9lnQ+44 ≈ ${rmrFromQ_Bieniawski(qCalc).toFixed(1)}` : classifyQBarton(qCalc),
          row.rmr89 !== null ? `${(row.rmr89 - rmrFromQ_Bieniawski(qCalc)).toFixed(1)} pts` : '0',
        ),
      );
    }
  }

  const errCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  let feedbackLevel: SectionDataset['feedbackLevel'] = 'success';
  let feedbackMessage = '';
  if (validCount === 0) {
    feedbackLevel = 'danger';
    feedbackMessage = `El archivo '${parsed.fileName}' (hoja '${parsed.sheetName}') no contiene las columnas requeridas para ${cfg.title}: ${cfg.requiredColumnsHint.join(', ')}.`;
  } else if (errCount > 0 || warnCount > 0) {
    feedbackLevel = 'warning';
    feedbackMessage = `Cargado '${parsed.fileName}' (${parsed.sheetName}) · ${validCount} registros válidos${parsed.excludedRowsCount ? `, ${parsed.excludedRowsCount} excluidos` : ''} · ${errCount} errores y ${warnCount} alertas.`;
  } else {
    feedbackMessage = `Cargado '${parsed.fileName}' (${parsed.sheetName}) · ${validCount} registros válidos${parsed.excludedRowsCount ? `, ${parsed.excludedRowsCount} excluidos` : ''} · 100% conformes.`;
  }

  return {
    sectionId,
    fileName: parsed.fileName,
    sheetName: parsed.sheetName,
    format: parsed.format,
    loadedAt: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
    totalRawRows: parsed.totalRawRows,
    excludedRowsCount: parsed.excludedRowsCount,
    recognizedColumns: parsed.presentColumns,
    rows: activeRows,
    issues,
    feedbackLevel,
    feedbackMessage,
  };
}

export interface CompatibleSectionMatch {
  sectionId: SectionId;
  validRowsCount: number;
  anomaliesCount: number;
  matchedColumns: string[];
}

function hasRequiredDataForSection(sectionId: SectionId, rows: NormalizedRow[]): boolean {
  const active = rows.filter((r) => !r.excluded);
  switch (sectionId) {
    case 'b89-rqd-abaco':
      return active.some((r) => r.rqdPct !== null);
    case 'b89-espaciamiento-abaco':
      return active.some((r) => r.spacingMm !== null || r.spacingCode !== null);
    case 'b89-resistencia-abaco':
      return active.some((r) => r.ucsMpa !== null || r.resistenciaCode !== null);
    case 'b89-rqd-espaciamiento':
    case 'b89-rqd-espaciamiento-boxplot':
      return active.some((r) => r.spacingMm !== null && r.spacingMm > 0 && r.rqdPct !== null);
    case 'b89-ff-rqd':
      return active.some(
        (r) =>
          r.rqdPct !== null &&
          (r.ffPerM !== null ||
            (r.spacingMm !== null && r.spacingMm > 0) ||
            (r.fracNaturales !== null && r.avanceM !== null && r.avanceM > 0)),
      );
    case 'b89-rmr-correlacion':
      return active.some((r) => r.rmr76 !== null && r.rmr89 !== null);
    case 'b89-perfiles':
      return active.some(
        (r) =>
          (r.hasta ?? r.profMedia ?? r.desde) !== null &&
          (r.rqdPct !== null || r.recPct !== null || r.rmr89 !== null || r.rmr76 !== null),
      );
    case 'q-rqd-espaciamiento':
    case 'q-rqd-espaciamiento-boxplot':
      return active.some(
        (r) => r.spacingMm !== null && r.spacingMm > 0 && (r.rqdQBarton !== null || r.rqdPct !== null),
      );
    case 'q-coherencia':
      return active.some(
        (r) =>
          (r.qBarton !== null && r.qBarton > 0) ||
          (r.jn !== null && r.jr !== null && r.ja !== null && r.jw !== null && r.srf !== null),
      );
  }
}

export function detectCompatibleSections(
  parsed: ParsedWorkbook,
  excludeSectionId: SectionId,
): CompatibleSectionMatch[] {
  const matches: CompatibleSectionMatch[] = [];
  for (const sec of SECTIONS) {
    if (sec.id === excludeSectionId) continue;
    if (!hasRequiredDataForSection(sec.id, parsed.rows)) continue;
    const ds = evaluateSectionDataset(sec.id, parsed);
    if (ds.issues.length === 0) continue;
    matches.push({
      sectionId: sec.id,
      validRowsCount: ds.issues.length,
      anomaliesCount: ds.issues.filter((i) => i.severity !== 'ok').length,
      matchedColumns: ds.recognizedColumns,
    });
  }
  return matches;
}
