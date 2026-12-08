import { create } from 'zustand';
import type { ParsedWorkbook, SectionDataset, SectionId } from '../types/validation';
import { evaluateSectionDataset, parseSpreadsheetBuffer } from '../utils/excelParser';
import { applyThemeToDom, getInitialDarkMode } from '../utils/theme';

interface ValidationStoreState {
  activeSection: SectionId;
  darkMode: boolean;
  isSidebarCollapsed: boolean;
  sections: Partial<Record<SectionId, SectionDataset>>;
  lastWorkbook: ParsedWorkbook | null;
  highlightedRowId: number | null;
  selectedRowId: number | null;
  importError: string | null;

  setActiveSection: (id: SectionId) => void;
  setDarkMode: (dark: boolean) => void;
  toggleSidebar: () => void;
  setHighlightedRowId: (rowId: number | null) => void;
  setSelectedRowId: (rowId: number | null) => void;
  importFileForSection: (sectionId: SectionId, file: File) => Promise<void>;
  reuseLastWorkbookForSection: (sectionId: SectionId) => void;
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

  setSelectedRowId: (rowId) =>
    set((s) => ({ selectedRowId: s.selectedRowId === rowId ? null : rowId })),

  importFileForSection: async (sectionId, file) => {
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseSpreadsheetBuffer(buffer, file.name);
      const dataset = evaluateSectionDataset(sectionId, parsed);
      set((s) => ({
        sections: { ...s.sections, [sectionId]: dataset },
        lastWorkbook: parsed,
        highlightedRowId: null,
        selectedRowId: null,
        importError: null,
      }));
    } catch (err) {
      set({
        importError: `No se pudo leer '${file.name}': ${err instanceof Error ? err.message : String(err)}`,
      });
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
  },

  clearSection: (sectionId) =>
    set((s) => {
      const next = { ...s.sections };
      delete next[sectionId];
      return {
        sections: next,
        highlightedRowId: null,
        selectedRowId: null,
        importError: null,
      };
    }),
}));
