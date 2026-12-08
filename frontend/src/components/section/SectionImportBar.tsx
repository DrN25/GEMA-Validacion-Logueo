import { useRef, useState, type DragEvent } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, RefreshCw, Trash2, Upload, AlertTriangle } from 'lucide-react';
import { SECTION_MAP } from '../../config/sections';
import { useValidationStore } from '../../store/useValidationStore';
import type { SectionId } from '../../types/validation';

interface SectionImportBarProps {
  sectionId: SectionId;
}

export function SectionImportBar({ sectionId }: SectionImportBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const {
    sections,
    lastWorkbook,
    importError,
    importFileForSection,
    reuseLastWorkbookForSection,
    clearSection,
  } = useValidationStore();

  const config = SECTION_MAP[sectionId];
  const dataset = sections[sectionId];

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await importFileForSection(sectionId, files[0]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const canReuseLast =
    Boolean(lastWorkbook) &&
    (!dataset || dataset.fileName !== lastWorkbook?.fileName || dataset.sheetName !== lastWorkbook?.sheetName);

  return (
    <section className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`rounded-2xl border-2 border-dashed p-4 transition-all ${
          isDragging
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
            : 'border-navy-800 bg-navy-950 hover:border-navy-600'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-100">Carga de Excel / CSV para esta sección</span>
                {dataset && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    Cargado · {dataset.format.toUpperCase()}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-400">Requeridas:</span>
                {config.requiredColumnsHint.map((col) => (
                  <span
                    key={col}
                    className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    {col}
                  </span>
                ))}
                {config.optionalColumnsHint.length > 0 && (
                  <>
                    <span className="ml-1 font-semibold text-slate-400">Opcionales:</span>
                    {config.optionalColumnsHint.map((col) => (
                      <span
                        key={col}
                        className="rounded-md border border-navy-800 bg-navy-900 px-2 py-0.5 text-slate-300"
                      >
                        {col}
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canReuseLast && lastWorkbook && (
              <button
                type="button"
                onClick={() => reuseLastWorkbookForSection(sectionId)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-navy-700 bg-navy-900 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                title={`Aplicar "${lastWorkbook.fileName}" ya cargado en memoria`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Evaluar «{lastWorkbook.fileName.slice(0, 22)}{lastWorkbook.fileName.length > 22 ? '…' : ''}»
              </button>
            )}

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <Upload className="h-3.5 w-3.5" />
              {dataset ? 'Reemplazar Excel' : 'Importar Excel'}
            </button>

            {dataset && (
              <button
                type="button"
                onClick={() => clearSection(sectionId)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
                title="Limpiar datos cargados en esta sección"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      {importError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{importError}</span>
        </div>
      )}

      {dataset && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            dataset.feedbackLevel === 'success'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
              : dataset.feedbackLevel === 'warning'
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                : 'border-rose-500/35 bg-rose-500/10 text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {dataset.feedbackLevel === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : dataset.feedbackLevel === 'warning' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span className="font-medium">{dataset.feedbackMessage}</span>
          </div>

          {dataset.recognizedColumns.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="opacity-75">Columnas detectadas:</span>
              {dataset.recognizedColumns.map((c) => (
                <span key={c} className="rounded bg-black/10 px-1.5 py-0.5 font-mono font-semibold dark:bg-white/10">
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
