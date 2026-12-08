import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileSpreadsheet,
  GitCompare,
  Layers,
  Moon,
  Ruler,
  ScatterChart,
  ShieldCheck,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { BARTON_SECTIONS, BIENIAWSKI_SECTIONS } from '../../config/sections';
import { useValidationStore } from '../../store/useValidationStore';
import type { SectionConfig, SectionId } from '../../types/validation';
import { BrandLogo } from './BrandLogo';

const SECTION_ICONS: Record<SectionId, typeof Activity> = {
  'b89-rqd-abaco': TrendingUp,
  'b89-espaciamiento-abaco': FileSpreadsheet,
  'b89-resistencia-abaco': ShieldCheck,
  'b89-rqd-espaciamiento': ScatterChart,
  'b89-rqd-espaciamiento-boxplot': BarChart3,
  'b89-ff-rqd': Activity,
  'b89-rmr-correlacion': GitCompare,
  'b89-perfiles': Layers,
  'q-rqd-espaciamiento': Compass,
  'q-rqd-espaciamiento-boxplot': Ruler,
  'q-coherencia': GitCompare,
};

function SidebarGroup({
  title,
  items,
  collapsed,
  activeSection,
  onSelect,
}: {
  title: string;
  items: SectionConfig[];
  collapsed: boolean;
  activeSection: SectionId;
  onSelect: (id: SectionId) => void;
}) {
  const sectionsState = useValidationStore((s) => s.sections);

  return (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-teal-200/70">
          {title}
        </div>
      )}
      {items.map((item) => {
        const Icon = SECTION_ICONS[item.id];
        const isActive = activeSection === item.id;
        const dataset = sectionsState[item.id];
        const issueCount = dataset ? dataset.issues.filter((i) => i.severity !== 'ok').length : 0;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            title={item.shortLabel}
            aria-current={isActive ? 'page' : undefined}
            className={`group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-teal-300/70 ${
              isActive
                ? 'bg-[#047857] text-white shadow-md shadow-emerald-950/40 ring-1 ring-emerald-300/35'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            } ${collapsed ? 'justify-center px-2' : ''}`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-200' : 'text-teal-300/75 group-hover:text-teal-200'}`} />
            {!collapsed && (
              <>
                <span className="flex-1 truncate">{item.shortLabel}</span>
                {dataset && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      issueCount > 0
                        ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/30'
                        : 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/30'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${issueCount > 0 ? 'bg-amber-300' : 'bg-emerald-300'}`} />
                    {issueCount > 0 ? issueCount : 'OK'}
                  </span>
                )}
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Sidebar() {
  const { activeSection, setActiveSection, isSidebarCollapsed, toggleSidebar, darkMode, setDarkMode, sections } =
    useValidationStore();

  const loadedCount = Object.keys(sections).length;

  return (
    <aside
      className={`flex h-screen shrink-0 flex-col border-r transition-all duration-200 ${
        darkMode ? 'border-[#16303D] bg-[#06181F]' : 'border-[#0A2932] bg-[#0B313B]'
      } ${isSidebarCollapsed ? 'w-[70px]' : 'w-[280px]'}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-3.5">
        <BrandLogo collapsed={isSidebarCollapsed} />
        <button
          type="button"
          onClick={toggleSidebar}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition hover:bg-white/15 hover:text-white"
          aria-label={isSidebarCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          title={isSidebarCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
        >
          {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3" aria-label="Navegación de gráficos y validaciones">
        <SidebarGroup
          title="BIENIAWSKI '89"
          items={BIENIAWSKI_SECTIONS}
          collapsed={isSidebarCollapsed}
          activeSection={activeSection}
          onSelect={setActiveSection}
        />

        <div className="border-t border-white/10 pt-2">
          <SidebarGroup
            title="Q DE BARTON"
            items={BARTON_SECTIONS}
            collapsed={isSidebarCollapsed}
            activeSection={activeSection}
            onSelect={setActiveSection}
          />
        </div>
      </nav>

      <footer className="space-y-2 border-t border-white/10 px-3 py-3">
        {!isSidebarCollapsed && (
          <div className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] text-white/75">
            <span>Secciones cargadas</span>
            <span className="font-mono font-bold text-teal-200">{loadedCount} / 11</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className={`flex w-full items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-teal-300 ${
            isSidebarCollapsed ? 'justify-center px-2' : 'justify-between'
          }`}
          title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        >
          <span className="flex items-center gap-2">
            {darkMode ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-teal-200" />}
            {!isSidebarCollapsed && <span>{darkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>}
          </span>
          {!isSidebarCollapsed && (
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-100">
              {darkMode ? 'Dark' : 'Light'}
            </span>
          )}
        </button>
      </footer>
    </aside>
  );
}
