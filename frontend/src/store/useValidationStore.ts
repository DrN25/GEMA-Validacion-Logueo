import { create } from 'zustand';
import { SECTION_MAP, SECTIONS } from '../config/sections';
import type { ParsedWorkbook, SectionDataset, SectionId } from '../types/validation';
import {
  detectCompatibleSections,
  evaluateSectionDataset,
  parseSpreadsheetBuffer,
  type CompatibleSectionMatch,
} from '../utils/excelParser';
import {
  downloadLocalExcelFile,
  fetchLocalExcelStatus,
  openLocalExcelFile,
  openLocalExcelFolder,
  subscribeLocalExcelEvents,
  uploadLocalExcel,
} from '../utils/localExcelApi';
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

  localSyncAvailable: boolean;
  localActiveFile: string | null;
  localDataDir: string | null;
  localLastMtimeMs: number | null;
  localLastSyncedAt: string | null;
  localSyncing: boolean;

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
  initLocalSync: () => () => void;
  syncFromLocalExcel: (opts?: { loadAllIfEmpty?: boolean; silent?: boolean }) => Promise<void>;
  openLocalFolder: () => Promise<void>;
  openLocalFile: () => Promise<void>;
}

const initialDark = getInitialDarkMode();
applyThemeToDom(initialDark);

function formatClockNow(): string {
  return new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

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

  localSyncAvailable: false,
  localActiveFile: null,
  localDataDir: null,
  localLastMtimeMs: null,
  localLastSyncedAt: null,
  localSyncing: false,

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

      // Persistir una copia en la carpeta local excel/ para habilitar sincronización automática al editar
      if (get().localSyncAvailable) {
        try {
          const savedStatus = await uploadLocalExcel(file.name, buffer);
          set({
            localActiveFile: savedStatus.activeFile,
            localDataDir: savedStatus.dataDir,
            localLastMtimeMs: savedStatus.mtimeMs,
            localLastSyncedAt: formatClockNow(),
          });
          get().pushNotification(
            'Copia guardada en excel/',
            `Se guardó '${savedStatus.activeFile}' en excel/. Usa «Abrir ubicación» o «Abrir Excel» para editarlo; al guardar se actualizará automáticamente.`,
            'info',
          );
        } catch (saveErr) {
          get().pushNotification(
            'Aviso de carpeta local',
            saveErr instanceof Error ? saveErr.message : String(saveErr),
            'warning',
          );
        }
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

  syncFromLocalExcel: async (opts) => {
    if (get().localSyncing) return;
    set({ localSyncing: true });
    try {
      const { buffer, fileName, mtimeMs } = await downloadLocalExcelFile();
      const parsed = parseSpreadsheetBuffer(buffer, fileName);
      const currentSections = get().sections;
      const loadedIds = Object.keys(currentSections) as SectionId[];
      const targetIds: SectionId[] =
        loadedIds.length === 0 || opts?.loadAllIfEmpty
          ? SECTIONS.map((sec) => sec.id)
          : loadedIds;

      const nextSections: Partial<Record<SectionId, SectionDataset>> = { ...currentSections };
      let updatedCount = 0;
      for (const id of targetIds) {
        const ds = evaluateSectionDataset(id, parsed);
        if (ds.issues.length > 0 || loadedIds.includes(id)) {
          nextSections[id] = ds;
          updatedCount++;
        }
      }

      const nowStr = formatClockNow();
      set({
        sections: nextSections,
        lastWorkbook: parsed,
        localActiveFile: fileName,
        localLastMtimeMs: mtimeMs,
        localLastSyncedAt: nowStr,
        importError: null,
      });

      if (!opts?.silent) {
        get().pushNotification(
          opts?.loadAllIfEmpty ? 'Excel local cargado' : 'Excel actualizado automáticamente',
          `${fileName} (${parsed.sheetName}) · ${updatedCount} gráfico(s) refrescados (${nowStr}).`,
          'info',
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ importError: msg });
      if (!opts?.silent) {
        get().pushNotification('Error leyendo Excel local', msg, 'error');
      }
    } finally {
      set({ localSyncing: false });
    }
  },

  initLocalSync: () => {
    let disposed = false;
    let unsubscribeSse: (() => void) | null = null;
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;

    const handleStatusChange = (st: {
      activeFile: string | null;
      dataDir: string;
      exists: boolean;
      mtimeMs: number | null;
    }) => {
      if (disposed) return;
      const prevMtime = get().localLastMtimeMs;
      const prevFile = get().localActiveFile;
      set({
        localSyncAvailable: true,
        localActiveFile: st.activeFile,
        localDataDir: st.dataDir,
      });

      if (!st.exists || !st.activeFile) return;
      const changed = prevFile !== st.activeFile || prevMtime !== st.mtimeMs;
      if (changed) {
        const isInitial = prevMtime === null && Object.keys(get().sections).length === 0;
        void get().syncFromLocalExcel({ loadAllIfEmpty: isInitial, silent: false });
      }
    };

    const startPollingFallback = () => {
      if (fallbackTimer || disposed) return;
      fallbackTimer = setInterval(async () => {
        if (disposed) return;
        const st = await fetchLocalExcelStatus();
        if (st) handleStatusChange(st);
      }, 3000);
    };

    void (async () => {
      const status = await fetchLocalExcelStatus();
      if (!status || disposed) return;

      handleStatusChange(status);

      unsubscribeSse = subscribeLocalExcelEvents(
        (evt) => {
          handleStatusChange(evt);
        },
        () => {
          startPollingFallback();
        },
      );
    })();

    return () => {
      disposed = true;
      unsubscribeSse?.();
      if (fallbackTimer) clearInterval(fallbackTimer);
    };
  },

  openLocalFolder: async () => {
    try {
      await openLocalExcelFolder();
    } catch (err) {
      get().pushNotification(
        'No se pudo abrir la carpeta',
        err instanceof Error ? err.message : String(err),
        'error',
      );
    }
  },

  openLocalFile: async () => {
    try {
      await openLocalExcelFile();
    } catch (err) {
      get().pushNotification(
        'No se pudo abrir el Excel',
        err instanceof Error ? err.message : String(err),
        'error',
      );
    }
  },
}));
