# Guía de Ingeniería — Validación Geomecánica (GEMA)

Plataforma **100% Frontend** (`React + Vite + TypeScript + Tailwind CSS + Zustand + SheetJS xlsx`) ubicada en `frontend/` para auditoría de logueo geomecánico (**Bieniawski '89** y **Q de Barton**).

## 1. Arquitectura Modular
- `src/types/`: contratos TypeScript estrictos (`validation.ts`).
- `src/config/`: definición única de secciones del sidebar (`sections.ts`).
- `src/utils/`: matemática geomecánica pura (`geomechMath.ts`), parser multi-formato (`excelParser.ts`), exportación PNG/SVG/Excel (`chartExport.ts`) y tema (`theme.ts`).
- `src/store/`: estado aislado por sección en Zustand (`useValidationStore.ts`).
- `src/components/ui/`: primitivas (`FloatingTooltip`, `ChartModal`, `ExpandableChartCard`).
- `src/components/layout/`: `BrandLogo`, `Sidebar`, `TopBar`.
- `src/components/section/`: `SectionImportBar`, `ValidationErrorsTable`, `SectionWorkspace`.
- `src/components/charts/`: gráficos SVG desacoplados y reutilizables.

## 2. Sistema Visual Petrol / Esmeralda (60-30-10 · WCAG 2.2 AA)
- **Modo Claro por defecto** (`<html class="light notranslate">`, clave `gema_val_theme`):
  - Canvas `#F3F8F7`, tarjetas `.surface-card` `#FFFFFF` borde `#D3E4E1`, sidebar petrol profundo `#0B313B`, acento esmeralda vivo `--accent: #047857` (contraste `>= 4.5:1` con texto blanco).
- **Modo Oscuro Negro Obsidiana**:
  - Canvas `#020609`, tarjetas `#08121A` borde `#16303D`, sidebar `#040B11`, acento `--accent: #059669` con texto técnico `#2DD4BF` / `#34D399`.
- En cabeceras oscuras fijas (`#0B313B`, `#081B24`), usar siempre colores literales (`text-white`, `text-[#CBE3E8]`), nunca `text-slate-100`.

## 3. Gráficos, Modales y Tooltips
- Todo gráfico debe envolverse en `ExpandableChartCard` con modal fullscreen (`ChartModal`) y botones `PNG` / `SVG` + cierre `X` sin texto redundante ni contornos blancos (`border-0`).
- Todos los tooltips interactivos se renderizan vía `FloatingTooltip` (`createPortal` en `document.body`, `position: fixed`, `pointer-events: none`) y limpian el hover en `onMouseLeave`, `scroll` y `blur`.

## 4. Verificación Obligatoria
1. `npm run test -- --run`
2. `npm run build`
3. Verificación en navegador Chrome real (modo claro y oscuro, carga de Excels reales de `Material/`, 0 errores de consola y contraste WCAG AA).
