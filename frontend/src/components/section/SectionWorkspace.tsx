import { FileSpreadsheet } from 'lucide-react';
import { SECTION_MAP } from '../../config/sections';
import { useValidationStore } from '../../store/useValidationStore';
import { AbacoRatingChart } from '../charts/AbacoRatingChart';
import { DepthProfilesPanel } from '../charts/DepthProfilesPanel';
import { PriestHudsonChart } from '../charts/PriestHudsonChart';
import { QBartonCoherenceChart } from '../charts/QBartonCoherenceChart';
import { RmrCorrelationChart } from '../charts/RmrCorrelationChart';
import { RqdSpacingChart } from '../charts/RqdSpacingChart';
import { SpacingPlaceholderCard } from '../charts/SpacingPlaceholderCard';
import { SectionImportBar } from './SectionImportBar';
import { ValidationErrorsTable } from './ValidationErrorsTable';

export function SectionWorkspace() {
  const { activeSection, sections, darkMode } = useValidationStore();
  const config = SECTION_MAP[activeSection];
  const dataset = sections[activeSection];

  const renderChart = () => {
    if (!dataset) return null;
    switch (activeSection) {
      case 'b89-rqd-abaco':
        return <AbacoRatingChart mode="rqd" rows={dataset.rows} issues={dataset.issues} darkMode={darkMode} />;
      case 'b89-espaciamiento-abaco':
        return <SpacingPlaceholderCard />;
      case 'b89-resistencia-abaco':
        return <AbacoRatingChart mode="ucs" rows={dataset.rows} issues={dataset.issues} darkMode={darkMode} />;
      case 'b89-rqd-espaciamiento':
        return <RqdSpacingChart framework="bieniawski89" withBoxplots={false} rows={dataset.rows} darkMode={darkMode} />;
      case 'b89-rqd-espaciamiento-boxplot':
        return <RqdSpacingChart framework="bieniawski89" withBoxplots={true} rows={dataset.rows} darkMode={darkMode} />;
      case 'b89-ff-rqd':
        return <PriestHudsonChart rows={dataset.rows} darkMode={darkMode} />;
      case 'b89-rmr-correlacion':
        return <RmrCorrelationChart rows={dataset.rows} darkMode={darkMode} />;
      case 'b89-perfiles':
        return <DepthProfilesPanel rows={dataset.rows} darkMode={darkMode} />;
      case 'q-rqd-espaciamiento':
        return <RqdSpacingChart framework="bartonQ" withBoxplots={false} rows={dataset.rows} darkMode={darkMode} />;
      case 'q-rqd-espaciamiento-boxplot':
        return <RqdSpacingChart framework="bartonQ" withBoxplots={true} rows={dataset.rows} darkMode={darkMode} />;
      case 'q-coherencia':
        return <QBartonCoherenceChart rows={dataset.rows} issues={dataset.issues} darkMode={darkMode} />;
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-5">
      <SectionImportBar sectionId={activeSection} />

      {!dataset ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-navy-800 bg-navy-950/70 px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-sm font-bold text-slate-100">Sin datos cargados</h2>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Importa un archivo Excel (.xlsx) o CSV con las columnas requeridas para evaluar {config.shortLabel}.
          </p>
        </div>
      ) : (
        <>
          {renderChart()}
          <ValidationErrorsTable dataset={dataset} />
        </>
      )}
    </div>
  );
}
