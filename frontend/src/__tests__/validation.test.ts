import fs from 'node:fs';
import path from 'node:path';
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
    expect(boxes.length).toBe(7);
  });

  it('parses Amphos 21 BE-AMP26-01_LOGUEO_ADICIONAL.xlsx and catches RQD rating mismatch & evaluates Q Barton', () => {
    const ab = loadBuffer('BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');
    const parsed = parseSpreadsheetBuffer(ab, 'BE-AMP26-01_LOGUEO_ADICIONAL.xlsx');

    expect(parsed.format).toBe('amphos21');
    expect(parsed.rows.length).toBeGreaterThan(50);
    expect(parsed.rows.some((r) => r.sondaje === 'BE-AMP26-01')).toBe(true);

    const rqdAbaco = evaluateSectionDataset('b89-rqd-abaco', parsed);
    const mismatchErrors = rqdAbaco.issues.filter((i) => i.severity === 'error');
    expect(mismatchErrors.length).toBeGreaterThan(0);

    const spacingTabular = evaluateSectionDataset('b89-espaciamiento-abaco', parsed);
    expect(spacingTabular.rows.length).toBe(parsed.rows.length);

    const qBand = evaluateSectionDataset('q-rqd-espaciamiento', parsed);
    expect(qBand.rows.length).toBe(parsed.rows.length);

    const qCoherence = evaluateSectionDataset('q-coherencia', parsed);
    expect(qCoherence.issues.length).toBeGreaterThan(0);
  });

  it('parses Validacion_logueo_sin mec_001_rev0 (3).xlsx keeping RMR76 and RMR89 columns separate', () => {
    const ab = loadBuffer('Validacion_logueo_sin mec_001_rev0 (3).xlsx');
    const parsed = parseSpreadsheetBuffer(ab, 'Validacion_logueo_sin mec_001_rev0 (3).xlsx');

    expect(parsed.format).toBe('gema-validacion');
    expect(parsed.rows.length).toBe(11);

    const bothRmr = parsed.rows.filter((r) => r.rmr76 !== null && r.rmr89 !== null);
    expect(bothRmr.length).toBe(11);

    const rmrCorr = evaluateSectionDataset('b89-rmr-correlacion', parsed);
    expect(rmrCorr.issues.length).toBe(11);

    const ffRqd = evaluateSectionDataset('b89-ff-rqd', parsed);
    expect(ffRqd.issues.length).toBe(11);

    const perfiles = evaluateSectionDataset('b89-perfiles', parsed);
    expect(perfiles.rows.some((r) => r.hasta !== null && r.rqdPct !== null)).toBe(true);
  });

  it('exposes all 11 sidebar sections with Espaciamiento Abaco having hasChart=false and supports clearSection', () => {
    expect(SECTIONS).toHaveLength(11);
    const spacingSec = SECTIONS.find((s) => s.id === 'b89-espaciamiento-abaco');
    expect(spacingSec?.hasChart).toBe(false);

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
    expect(matchIds).toContain('b89-espaciamiento-abaco');
    expect(matchIds).toContain('b89-resistencia-abaco');
    expect(matchIds).toContain('b89-rqd-espaciamiento');
    expect(matchIds).toContain('q-coherencia');
    expect(matchIds).not.toContain('b89-rmr-correlacion');

    const abGema = loadBuffer('Validacion_logueo_sin mec_001_rev0 (3).xlsx');
    const parsedGema = parseSpreadsheetBuffer(abGema, 'Validacion_logueo_sin mec_001_rev0 (3).xlsx');
    const matchesGema = detectCompatibleSections(parsedGema, 'b89-rmr-correlacion');
    expect(matchesGema.map((m) => m.sectionId)).toContain('b89-perfiles');
    expect(matchesGema.map((m) => m.sectionId)).toContain('b89-ff-rqd');
    expect(matchesGema.map((m) => m.sectionId)).not.toContain('q-coherencia');

    useValidationStore.setState({
      sections: {},
      notifications: [],
      pendingCompatiblePrompt: {
        sourceSectionId: 'b89-rqd-abaco',
        workbook: parsedAmphos,
        matches: matchesAmphos,
      },
    });

    useValidationStore.getState().applyCompatibleSections(['b89-resistencia-abaco', 'q-coherencia']);
    const stateAfter = useValidationStore.getState();
    expect(stateAfter.pendingCompatiblePrompt).toBeNull();
    expect(stateAfter.sections['b89-resistencia-abaco']).toBeDefined();
    expect(stateAfter.sections['q-coherencia']).toBeDefined();
    expect(stateAfter.notifications.length).toBeGreaterThan(0);
  });
});
