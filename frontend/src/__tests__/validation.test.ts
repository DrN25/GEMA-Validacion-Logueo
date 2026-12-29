import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { SECTIONS } from '../config/sections';
import { useValidationStore } from '../store/useValidationStore';
import {
  detectCompatibleSections,
  evaluateSectionDataset,
  parseSpreadsheetBuffer,
} from '../utils/excelParser';
import {
  computeLogBoxplots,
  computeLogDomain,
  computeQBarton,
  evaluateBieniawskiBand,
  evaluatePriestHudson,
  expectedRqdQ,
  phTeorico,
  ratingContinuoResistencia,
  ratingContinuoRqd,
  ratingDiscretoEspaciamiento89,
  ratingDiscretoResistencia,
  ratingDiscretoRqd,
  rmrFromQ_Barton,
  rmrFromQ_Bieniawski,
} from '../utils/geomechMath';

const MATERIAL_DIR = fs.existsSync(path.resolve(__dirname, '../../../../Material'))
  ? path.resolve(__dirname, '../../../../Material')
  : path.resolve(__dirname, '../../../Material');

function loadBuffer(relPath: string): ArrayBuffer {
  const fullPath = path.join(MATERIAL_DIR, relPath);
  const buf = fs.readFileSync(fullPath);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

describe('Geomechanics math engine', () => {
  it('computes RQD discrete and continuous spline ratings accurately', () => {
    expect(ratingDiscretoRqd(10)).toBe(3);
    expect(ratingDiscretoRqd(40)).toBe(8);
    expect(ratingDiscretoRqd(65)).toBe(13);
    expect(ratingDiscretoRqd(82)).toBe(17);
    expect(ratingDiscretoRqd(95)).toBe(20);

    expect(ratingContinuoRqd(0)).toBe(3);
    expect(ratingContinuoRqd(50)).toBeCloseTo(9.95, 1);
    expect(ratingContinuoRqd(100)).toBe(20);
  });

  it('computes Spacing 89 discrete rating from mm and letter code', () => {
    expect(ratingDiscretoEspaciamiento89(2500)).toBe(20);
    expect(ratingDiscretoEspaciamiento89(900)).toBe(15);
    expect(ratingDiscretoEspaciamiento89(350)).toBe(10);
    expect(ratingDiscretoEspaciamiento89(120)).toBe(8);
    expect(ratingDiscretoEspaciamiento89(40)).toBe(5);
    expect(ratingDiscretoEspaciamiento89(null, 'D')).toBe(15);
    expect(ratingDiscretoEspaciamiento89(null, 'B')).toBe(8);
  });

  it('computes UCS Chart A PCHIP and discrete ratings', () => {
    expect(ratingDiscretoResistencia(0.5)).toBe(0);
    expect(ratingDiscretoResistencia(4)).toBe(1);
    expect(ratingDiscretoResistencia(15)).toBe(2);
    expect(ratingDiscretoResistencia(40)).toBe(4);
    expect(ratingDiscretoResistencia(80)).toBe(7);
    expect(ratingDiscretoResistencia(150)).toBe(12);
    expect(ratingDiscretoResistencia(260)).toBe(15);

    expect(ratingContinuoResistencia(0)).toBe(1);
    expect(ratingContinuoResistencia(100)).toBeCloseTo(9.5, 1);
    expect(ratingContinuoResistencia(240)).toBe(15);
  });

  it('evaluates Priest-Hudson and Q-Barton formulas properly', () => {
    expect(phTeorico(0)).toBe(100);
    expect(phTeorico(10)).toBeCloseTo(73.575888, 3);
    expect(evaluatePriestHudson(74, 10).status).toBe('dentro');

    expect(expectedRqdQ(0)).toBe(10);
    expect(expectedRqdQ(8)).toBe(10);
    expect(expectedRqdQ(45)).toBe(45);

    const q = computeQBarton(45, 9, 1.5, 2, 1, 2.5);
    expect(q).toBeCloseTo((45 / 9) * (1.5 / 2) * (1 / 2.5), 5);
    expect(rmrFromQ_Bieniawski(1)).toBeCloseTo(44, 5);
    expect(rmrFromQ_Barton(1)).toBeCloseTo(50, 5);

    expect(evaluateBieniawskiBand(65, 200).status).toBe('dentro');
    expect(evaluateBieniawskiBand(98, 100).status).toBe('sobre');
    expect(evaluateBieniawskiBand(5, 300).status).toBe('bajo');

    expect(computeLogDomain([17, 1600])).toEqual({ xMin: 10, xMax: 2000 });
    expect(computeLogDomain([17, 2600])).toEqual({ xMin: 10, xMax: 3000 });
  });
});

describe('Real Excel & CSV parsing parity', () => {
  it('parses BE-AMP26-01_RQD_Espaciamiento_LISTO (1).csv matching main.py boxplot bins', () => {
    const ab = loadBuffer('grafico_last/grafico/BE-AMP26-01_RQD_Espaciamiento_LISTO (1).csv');
    const parsed = parseSpreadsheetBuffer(ab, 'BE-AMP26-01_RQD_Espaciamiento_LISTO (1).csv');

    expect(parsed.format).toBe('tabular-csv');
    expect(parsed.rows.length).toBeGreaterThanOrEqual(160);

    const boxDataset = evaluateSectionDataset('b89-rqd-espaciamiento-boxplot', parsed);
    const validPts = boxDataset.rows
      .filter((r) => r.spacingMm && r.spacingMm > 0 && r.rqdPct !== null)
      .map((r) => ({ x: r.spacingMm!, y: r.rqdPct! }));
    const boxes = computeLogBoxplots(validPts, 5);

    expect(validPts.length).toBe(160);
    expect(boxes.length).toBeGreaterThanOrEqual(7);
  });

  it('parses Amphos 21 BE-AMP26-01_LOGUEO_ADICIONAL.xlsx and catches RQD rating mismatch', () => {
    const ab = loadBuffer('BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');
    const parsed = parseSpreadsheetBuffer(ab, 'BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');

    expect(parsed.format).toBe('amphos21');
    expect(parsed.rows.length).toBeGreaterThan(50);
    expect(parsed.rows.some((r) => r.sondaje === 'BE-AMP26-01')).toBe(true);

    const rqdAbaco = evaluateSectionDataset('b89-rqd-abaco', parsed);
    const mismatchErrors = rqdAbaco.issues.filter((i) => i.severity === 'error');
    expect(mismatchErrors.length).toBeGreaterThan(0);
  });

  it('parses Validacion_logueo_sin mec_001_rev0 (3).xlsx keeping RMR76 and RMR89 columns separate', () => {
    const ab = loadBuffer('Validacion_logueo_sin mec_001_rev0 (3).xlsx');
    const parsed = parseSpreadsheetBuffer(ab, 'Validacion_logueo_sin mec_001_rev0 (3).xlsx');

    expect(parsed.format).toBe('gema-validacion');
    expect(parsed.rows.length).toBe(11);

    const bothRmr = parsed.rows.filter((r) => r.rmr76 !== null && r.rmr89 !== null);
    expect(bothRmr.length).toBe(11);
  });

  it('exposes the 4 active Bieniawski 89 sidebar sections and supports clearSection', () => {
    expect(SECTIONS).toHaveLength(4);
    expect(SECTIONS.map((s) => s.id)).toEqual([
      'b89-rqd-abaco',
      'b89-resistencia-abaco',
      'b89-rqd-espaciamiento',
      'b89-rqd-espaciamiento-boxplot',
    ]);

    const ab = loadBuffer('BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');
    const parsed = parseSpreadsheetBuffer(ab, 'BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');
    const ds = evaluateSectionDataset('b89-rqd-abaco', parsed);

    useValidationStore.setState((s) => ({
      sections: { ...s.sections, 'b89-rqd-abaco': ds },
    }));
    expect(useValidationStore.getState().sections['b89-rqd-abaco']).toBeDefined();

    useValidationStore.getState().clearSection('b89-rqd-abaco');
    expect(useValidationStore.getState().sections['b89-rqd-abaco']).toBeUndefined();
  });

  it('detects compatible additional charts across real files and batch-loads selected sections with notifications', () => {
    const abAmphos = loadBuffer('BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');
    const parsedAmphos = parseSpreadsheetBuffer(abAmphos, 'BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');
    const matchesAmphos = detectCompatibleSections(parsedAmphos, 'b89-rqd-abaco');
    const matchIds = matchesAmphos.map((m) => m.sectionId);

    expect(matchIds).not.toContain('b89-rqd-abaco');
    expect(matchIds).toContain('b89-resistencia-abaco');
    expect(matchIds).toContain('b89-rqd-espaciamiento');
    expect(matchIds).toContain('b89-rqd-espaciamiento-boxplot');

    const abGema = loadBuffer('Validacion_logueo_sin mec_001_rev0 (3).xlsx');
    const parsedGema = parseSpreadsheetBuffer(abGema, 'Validacion_logueo_sin mec_001_rev0 (3).xlsx');
    const matchesGema = detectCompatibleSections(parsedGema, 'b89-rqd-abaco');
    expect(matchesGema.map((m) => m.sectionId)).toContain('b89-resistencia-abaco');

    useValidationStore.setState({
      sections: {},
      notifications: [],
      pendingCompatiblePrompt: {
        sourceSectionId: 'b89-rqd-abaco',
        workbook: parsedAmphos,
        matches: matchesAmphos,
      },
    });

    useValidationStore.getState().applyCompatibleSections(['b89-resistencia-abaco', 'b89-rqd-espaciamiento']);
    const stateAfter = useValidationStore.getState();
    expect(stateAfter.pendingCompatiblePrompt).toBeNull();
    expect(stateAfter.sections['b89-resistencia-abaco']).toBeDefined();
    expect(stateAfter.sections['b89-rqd-espaciamiento']).toBeDefined();
    expect(stateAfter.notifications.length).toBeGreaterThan(0);
  });

  it('parses minimal Hoja1 sheets with "Espaciamiento mm" (without parens/underscore) and "Número fracturas"', () => {
    const aoa = [
      ['Corrida', 'RQD', 'Longitu recu', 'Número fracturas', 'Espaciamiento mm'],
      [1, 0, 0.5, '-', '-'],
      [5, 0, 0.4, 3, 100],
      [8, 83.07, 1.3, 6, 185.71],
      [10, 86, 0.5, 2, 166.67],
      [25, 15.71, 0.7, 1, 350],
      [51, 100, 1.5, 1, 750],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hoja1');
    const u8 = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseSpreadsheetBuffer(u8, 'hoja1_espaciamiento_mm.xlsx');
    expect(parsed.format).toBe('tabular-csv');
    expect(parsed.rows).toHaveLength(6);
    expect(parsed.rows[0].spacingMm).toBeNull();
    expect(parsed.rows[1].spacingMm).toBe(100);
    expect(parsed.rows[1].fracNaturales).toBe(3);

    const dsEsp = evaluateSectionDataset('b89-rqd-espaciamiento', parsed);
    expect(dsEsp.issues.length).toBe(5);
    expect(dsEsp.issues.some((i) => i.detail.includes('FF '))).toBe(false);

    const dsBox = evaluateSectionDataset('b89-rqd-espaciamiento-boxplot', parsed);
    expect(dsBox.issues.some((i) => i.severity !== 'ok' && i.detail.includes('FF '))).toBe(true);

    const matches = detectCompatibleSections(parsed, 'b89-rqd-abaco').map((m) => m.sectionId);
    expect(matches).toContain('b89-rqd-espaciamiento');
    expect(matches).toContain('b89-rqd-espaciamiento-boxplot');
  });

  it('recognizes minor sheet name variations and ignores "Logueo estructural orientado"', () => {
    const ab = loadBuffer('BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');
    const wb = XLSX.read(new Uint8Array(ab), { type: 'array' });
    const origSheet = wb.Sheets['Logueo geotécnico'];
    const origEstruct = wb.Sheets['Logueo estructural orientado'];

    const renamedWb = XLSX.utils.book_new();
    // Put estructural FIRST to ensure fuzzy matcher never picks it
    XLSX.utils.book_append_sheet(renamedWb, origEstruct, 'Logueo estructural orientado');
    XLSX.utils.book_append_sheet(renamedWb, origSheet, 'Log. Geotec (v2)');
    const renamedAb = XLSX.write(renamedWb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseSpreadsheetBuffer(renamedAb, 'variacion_nombre_hoja.xlsx');
    expect(parsed.format).toBe('amphos21');
    expect(parsed.sheetName).toBe('Log. Geotec (v2)');
    expect(parsed.rows.length).toBeGreaterThan(100);
  });
});
