export type FrameworkId = 'bieniawski89' | 'bartonQ';

export type SectionId =
  | 'b89-rqd-abaco'
  | 'b89-espaciamiento-abaco'
  | 'b89-resistencia-abaco'
  | 'b89-rqd-espaciamiento'
  | 'b89-rqd-espaciamiento-boxplot'
  | 'b89-ff-rqd'
  | 'b89-rmr-correlacion'
  | 'b89-perfiles'
  | 'q-rqd-espaciamiento'
  | 'q-rqd-espaciamiento-boxplot'
  | 'q-coherencia';

export type WorkbookFormat = 'amphos21' | 'gema-validacion' | 'tabular-csv';

export type ValidationSeverity = 'ok' | 'warning' | 'error';

export type BandStatus = 'dentro' | 'sobre' | 'bajo';

export interface SectionConfig {
  id: SectionId;
  framework: FrameworkId;
  frameworkLabel: string;
  title: string;
  shortLabel: string;
  description: string;
  requiredColumnsHint: string[];
  optionalColumnsHint: string[];
  hasChart: boolean;
}

export interface NormalizedRow {
  rowId: number;
  excelRow: number;
  sondaje: string;
  corrida: string;
  desde: number | null;
  hasta: number | null;
  profMedia: number | null;
  litologia: string;
  avanceM: number | null;
  recM: number | null;
  recPct: number | null;
  longRqdM: number | null;
  longRocaFractM: number | null;
  fracNaturales: number | null;
  fracTotales: number | null;
  fracBuzLt30: number | null;
  fracBuz30_60: number | null;
  fracBuzGt60: number | null;
  ffPerM: number | null;
  rqdPct: number | null;
  rqdRating76: number | null;
  rqdRating89: number | null;
  spacingMm: number | null;
  spacingCode: string | null;
  spacingRating76: number | null;
  spacingRating89: number | null;
  ucsMpa: number | null;
  resistenciaCode: string | null;
  resRating76: number | null;
  resRating89: number | null;
  aberturaRating76: number | null;
  aberturaRating89: number | null;
  rugosidadRating76: number | null;
  rugosidadRating89: number | null;
  rellenoClass: number | null;
  rellenoRating76: number | null;
  rellenoRating89: number | null;
  intemperismoRating76: number | null;
  intemperismoRating89: number | null;
  condJuntas76: number | null;
  condJuntas89: number | null;
  rmr76: number | null;
  rmr89: number | null;
  rqdQBarton: number | null;
  jn: number | null;
  jr: number | null;
  ja: number | null;
  jw: number | null;
  srf: number | null;
  qBarton: number | null;
  clasifQ: string | null;
  excluded: boolean;
  exclusionReason: string | null;
}

export interface ValidationIssue {
  rowId: number;
  excelRow: number;
  sondaje: string;
  corrida: string;
  profundidad: string;
  litologia: string;
  severity: ValidationSeverity;
  code: string;
  summary: string;
  detail: string;
  measuredLabel: string;
  expectedLabel: string;
  deltaLabel: string;
}

export interface SectionDataset {
  sectionId: SectionId;
  fileName: string;
  sheetName: string;
  format: WorkbookFormat;
  loadedAt: string;
  totalRawRows: number;
  excludedRowsCount: number;
  recognizedColumns: string[];
  rows: NormalizedRow[];
  issues: ValidationIssue[];
  feedbackLevel: 'success' | 'warning' | 'danger';
  feedbackMessage: string;
}

export interface ParsedWorkbook {
  fileName: string;
  sheetName: string;
  format: WorkbookFormat;
  totalRawRows: number;
  excludedRowsCount: number;
  presentColumns: string[];
  rows: NormalizedRow[];
}

export interface HoverPointState {
  rowId: number;
  clientX: number;
  clientY: number;
  borderColor?: string;
  title: string;
  lines: { label: string; value: string; tone?: 'default' | 'emerald' | 'amber' | 'rose' | 'cyan' }[];
}
