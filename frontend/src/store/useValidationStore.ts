import { create } from 'zustand';
import { SECTION_MAP } from '../config/sections';
import type { ParsedWorkbook, SectionDataset, SectionId } from '../types/validation';
import {
  detectCompatibleSections,
  evaluateSectionDataset,
  parseSpreadsheetBuffer,
  type CompatibleSectionMatch,
} from '../utils/excelParser';
import { applyThemeToDom, getInitialDarkMode } from '../utils/theme';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotificationItemData {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
}

export interface PendingCompatiblePrompt {
  sourceSectionId: SectionId;
  workbook: ParsedWorkbook;
  matches: CompatibleSectionMatch[];
}

interface ValidationStoreState {
  activeSection: SectionId;
  darkMode: boolean;
  isSidebarCollapsed: boolean;
  sections: Partial<Record<SectionId, SectionDataset>>;
  lastWorkbook: ParsedWorkbook | null;
  highlightedRowId: number | null;
  selectedRowId: number | null;
  importError: string | null;
  notifications: NotificationItemData[];
  pendingCompatiblePrompt: PendingCompatiblePrompt | null;

  setActiveSection: (id: SectionId) => void;
  setDarkMode: (dark: boolean) => void;
  toggleSidebar: () => void;
  setHighlightedRowId: (rowId: number | null) => void;
  setSelectedRowId: (rowId: number | null) => void;
  pushNotification: (title: string, message: string, type?: NotificationType) => void;
  dismissNotification: (id: number) => void;
  importFileForSection: (sectionId: SectionId, file: File) => Promise<void>;
  reuseLastWorkbookForSection: (sectionId: SectionId) => void;
  applyCompatibleSections: (sectionIds: SectionId[]) => void;
  dismissCompatiblePrompt: () => void;
  clearSection: (sectionId: SectionId) => void;
}

const initialDark = getInitialDarkMode();
applyThemeToDom(initialDark);

export const useValidationStore = create<ValidationStoreState>((set, get) => ({
  activeSection: 'b89-rqd-abaco',
  darkMode: initialDark,
  isSidebarCollapsed: false,
  sections: {},
  lastWorkbook: null,
  highlightedRowId: null,
  selectedRowId: null,
  importError: null,
  notifications: [],
  pendingCompatiblePrompt: null,

  setActiveSection: (id) =>
    set({
      activeSection: id,
      highlightedRowId: null,
      selectedRowId: null,
      importError: null,
    }),

  setDarkMode: (dark) => {
    applyThemeToDom(dark);
    set({ darkMode: dark });
  },

  toggleSidebar: () => set((s) => ({ isSidebarCollapsed: !s.isSidebarCollapsed })),

  setHighlightedRowId: (rowId) => set({ highlightedRowId: rowId }),

  setSelectedRowId: (rowId) => set({ selectedRowId: rowId }),

  pushNotification: (title, message, type = 'success') =>
    set((s) => ({
      notifications: [
        ...s.notifications,
        { id: Date.now() + Math.random(), type, title, message },
      ],
    })),

  dismissNotification: (id) =>
    set((s) => ({
      notifications: s.notifications.filter((n) => n.id !== id),
    })),

  importFileForSection: async (sectionId, file) => {
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseSpreadsheetBuffer(buffer, file.name);
      const dataset = evaluateSectionDataset(sectionId, parsed);
      const matches = detectCompatibleSections(parsed, sectionId);
      const errCount = dataset.issues.filter((i) => i.severity === 'error').length;
      const warnCount = dataset.issues.filter((i) => i.severity === 'warning').length;

      set((s) => ({
        sections: { ...s.sections, [sectionId]: dataset },
        lastWorkbook: parsed,
        highlightedRowId: null,
        selectedRowId: null,
        importError: null,
        pendingCompatiblePrompt:
          matches.length > 0
            ? { sourceSectionId: sectionId, workbook: parsed, matches }
            : null,
      }));

      const secLabel = SECTION_MAP[sectionId].shortLabel;
      if (dataset.issues.length === 0) {
        get().pushNotification(
          'Columnas insuficientes',
          `${file.name} no contiene datos válidos requeridos para ${secLabel}.`,
          'warning',
        );
      } else {
        const anomalyText =
          errCount + warnCount > 0
            ? `${errCount} errores y ${warnCount} alertas`
            : '100% conformes';
        get().pushNotification(
          `${secLabel} cargado`,
          `${file.name} · ${dataset.issues.length} corridas (${anomalyText}).`,
          errCount > 0 || warnCount > 0 ? 'warning' : 'success',
        );
      }
    } catch (err) {
      const msg = `No se pudo leer '${file.name}': ${err instanceof Error ? err.message : String(err)}`;
      set({ importError: msg });
      get().pushNotification('Error de importación', msg, 'error');
    }
  },

  reuseLastWorkbookForSection: (sectionId) => {
    const wb = get().lastWorkbook;
    if (!wb) return;
    const dataset = evaluateSectionDataset(sectionId, wb);
    set((s) => ({
      sections: { ...s.sections, [sectionId]: dataset },
      highlightedRowId: null,
      selectedRowId: null,
      importError: null,
    }));
    get().pushNotification(
      `${SECTION_MAP[sectionId].shortLabel} evaluado`,
      `${wb.fileName} · ${dataset.issues.length} corridas procesadas.`,
      'info',
    );
  },

  applyCompatibleSections: (sectionIds) => {
    const prompt = get().pendingCompatiblePrompt;
    if (!prompt) return;

    if (sectionIds.length === 0) {
      set({ pendingCompatiblePrompt: null });
      return;
    }

    const nextSections = { ...get().sections };
    for (const id of sectionIds) {
      nextSections[id] = evaluateSectionDataset(id, prompt.workbook);
    }

    set({
      sections: nextSections,
      pendingCompatiblePrompt: null,
    });

    get().pushNotification(
      'Gráficos cargados en lote',
      `Se procesaron ${sectionIds.length} secciones adicionales desde ${prompt.workbook.fileName}.`,
      'success',
    );
  },

  dismissCompatiblePrompt: () => set({ pendingCompatiblePrompt: null }),

  clearSection: (sectionId) => {
    set((s) => {
      const next = { ...s.sections };
      delete next[sectionId];
      return {
        sections: next,
        highlightedRowId: null,
        selectedRowId: null,
        importError: null,
      };
    });
    get().pushNotification(
      'Sección limpiada',
      `Se limpiaron los datos de ${SECTION_MAP[sectionId].shortLabel}.`,
      'info',
    );
  },
}));
