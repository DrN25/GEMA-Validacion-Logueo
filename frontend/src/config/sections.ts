import type { SectionConfig, SectionId } from '../types/validation';

export const SECTIONS: SectionConfig[] = [
  {
    id: 'b89-rqd-abaco',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: 'RQD Ábaco (% - Rating)',
    shortLabel: 'RQD Ábaco (% - Rating)',
    description:
      'Evalúa RQD (%) contra el Ábaco continuo (Chart B, CubicSpline 21 anclajes) y la tabla discreta RMR’89 (3, 8, 13, 17, 20), detectando desfases con el rating registrado.',
    requiredColumnsHint: ['RQD (%)'],
    optionalColumnsHint: ['RQD (Valor RMR)', 'Sondaje', 'Corrida', 'Litología'],
    hasChart: true,
  },
  {
    id: 'b89-espaciamiento-abaco',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: 'Espaciamiento Ábaco',
    shortLabel: 'Espaciamiento Ábaco',
    description:
      'Importador y auditoría tabular de Espaciamiento (mm o código A–E) frente a la tabla discreta de Bieniawski ’89 (5, 8, 10, 15, 20). El gráfico del ábaco queda desactivado por el momento.',
    requiredColumnsHint: ['Espaciamiento (mm / cm / m / Código A–E)'],
    optionalColumnsHint: ['Espaciamiento (Valor RMR)', 'Sondaje', 'Corrida'],
    hasChart: false,
  },
  {
    id: 'b89-resistencia-abaco',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: 'Resistencia Ábaco (UCS - Rating)',
    shortLabel: 'Resistencia Ábaco',
    description:
      'Contrasta UCS (MPa) o clase ISRM (R0–R6) frente al Ábaco Chart A (PCHIP), el escalón discreto R1 (0, 1, 2, 4, 7, 12, 15) y el puntaje registrado.',
    requiredColumnsHint: ['UCS (MPa) o Resistencia (R0–R6)'],
    optionalColumnsHint: ['Resistencia (Valor RMR)', 'Sondaje', 'Corrida'],
    hasChart: true,
  },
  {
    id: 'b89-rqd-espaciamiento',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: 'RQD + Espaciamiento (mm)',
    shortLabel: 'RQD + Espaciamiento mm',
    description:
      'Gráfico logarítmico Bieniawski ’89 Chart D con curvas Límite Inferior, Promedio y Límite Superior para detectar corridas sobre o bajo la banda física.',
    requiredColumnsHint: ['Espaciamiento (mm)', 'RQD (%)'],
    optionalColumnsHint: ['Sondaje', 'Corrida', 'Litología', 'Estado / Motivo_exclusion'],
    hasChart: true,
  },
  {
    id: 'b89-rqd-espaciamiento-boxplot',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: 'RQD + Espaciamiento (mm) + Frec. Fract. (Boxplot)',
    shortLabel: 'RQD + Esp. + Frec. (Boxplot)',
    description:
      'Réplica exacta de main.py: dispersión sobre eje logarítmico, escala superior invertida de frecuencia lineal (1000 / espaciamiento m⁻¹) y 12 intervalos con bigotes de Tukey (n ≥ 5).',
    requiredColumnsHint: ['Espaciamiento (mm)', 'RQD (%)'],
    optionalColumnsHint: ['Frecuencia Fracturas (m⁻¹)', 'Estado', 'Motivo_exclusion'],
    hasChart: true,
  },
  {
    id: 'b89-ff-rqd',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: 'FF/1m vs RQD (%) — Priest & Hudson',
    shortLabel: 'FF/1m vs RQD (Priest-Hudson)',
    description:
      'Valida la coherencia entre la frecuencia de fracturas (FF/1m) y el RQD (%) frente a la curva teórica 100·e^(-0.1λ)·(0.1λ+1) y las envolventes de control.',
    requiredColumnsHint: ['FF/1m (o Espaciamiento mm / Frac. Nat + Avance)', 'RQD (%)'],
    optionalColumnsHint: ['Sondaje', 'Corrida', 'Litología'],
    hasChart: true,
  },
  {
    id: 'b89-rmr-correlacion',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: "Correlación RMR'76 vs RMR'89",
    shortLabel: "Correlación RMR'76 vs RMR'89",
    description:
      'Compara RMR’76 y RMR’89 por corrida en el formato Validación_Logueo, resaltando desviaciones atípicas respecto a la tendencia esperada.',
    requiredColumnsHint: ["RMR'76", "RMR'89"],
    optionalColumnsHint: ['Sondaje', 'Corrida', 'Profundidad', 'Litología'],
    hasChart: true,
  },
  {
    id: 'b89-perfiles',
    framework: 'bieniawski89',
    frameworkLabel: "BIENIAWSKI '89",
    title: 'Perfiles por Profundidad (m)',
    shortLabel: 'Perfiles por Profundidad',
    description:
      'Agrupa los perfiles por profundidad del libro Validación_Logueo (RQD/REC/RMR, fracturas por buzamiento, longitud fracturada vs trozos >10 cm y valoraciones de juntas).',
    requiredColumnsHint: ['Profundidad (Hasta / Desde m)'],
    optionalColumnsHint: ['Rec (%)', 'RQD (%)', "RMR'76", "RMR'89", 'Fracturas Naturales', 'Relleno/Intemperismo'],
    hasChart: true,
  },
  {
    id: 'q-rqd-espaciamiento',
    framework: 'bartonQ',
    frameworkLabel: 'Q DE BARTON',
    title: 'RQD (Q Barton) + Espaciamiento (mm)',
    shortLabel: 'RQD + Espaciamiento mm',
    description:
      'Evalúa RQD (Q Barton) —con verificación de la regla del piso mínimo en 10%— frente al Espaciamiento (mm) sobre las envolventes de Bieniawski.',
    requiredColumnsHint: ['RQD (Q Barton) o RQD (%)', 'Espaciamiento (mm)'],
    optionalColumnsHint: ['RQD (%) original', 'Q Barton', 'Sondaje', 'Corrida'],
    hasChart: true,
  },
  {
    id: 'q-rqd-espaciamiento-boxplot',
    framework: 'bartonQ',
    frameworkLabel: 'Q DE BARTON',
    title: 'RQD (Q Barton) + Espaciamiento (mm) + Frec. Fract. (Boxplot)',
    shortLabel: 'RQD + Esp. + Frec. (Boxplot)',
    description:
      'Análisis estadístico por cajas de Tukey en 12 intervalos logarítmicos usando RQD (Q Barton) y frecuencia lineal de fracturas (m⁻¹).',
    requiredColumnsHint: ['RQD (Q Barton) o RQD (%)', 'Espaciamiento (mm)'],
    optionalColumnsHint: ['Frecuencia Fracturas (m⁻¹)', 'Q Barton'],
    hasChart: true,
  },
  {
    id: 'q-coherencia',
    framework: 'bartonQ',
    frameworkLabel: 'Q DE BARTON',
    title: 'Coherencia Q de Barton (Fórmula & Q vs RMR’89)',
    shortLabel: 'Coherencia Q & Q vs RMR',
    description:
      'Recalcula Q = (RQD_Q / Jn)·(Jr / Ja)·(Jw / SRF) verificando rangos válidos de Barton (1974) y compara contra RMR’89 mediante RMR = 9·ln(Q) + 44.',
    requiredColumnsHint: ['RQD (Q Barton)', 'Jn', 'Jr', 'Ja', 'Jw', 'SRF'],
    optionalColumnsHint: ['Q Barton registrado', "RMR'89", 'Clasificación Q'],
    hasChart: true,
  },
];

export const SECTION_MAP: Record<SectionId, SectionConfig> = SECTIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SectionId, SectionConfig>,
);

export const BIENIAWSKI_SECTIONS = SECTIONS.filter((s) => s.framework === 'bieniawski89');
export const BARTON_SECTIONS = SECTIONS.filter((s) => s.framework === 'bartonQ');
