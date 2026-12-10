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
      'Dispersión logarítmica con escala superior invertida de frecuencia lineal (1000 / espaciamiento m⁻¹) y 12 intervalos con bigotes de Tukey (n ≥ 5).',
    requiredColumnsHint: ['Espaciamiento (mm)', 'RQD (%)'],
    optionalColumnsHint: ['Frecuencia Fracturas (m⁻¹)', 'Estado', 'Motivo_exclusion'],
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
