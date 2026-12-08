interface BrandLogoProps {
  collapsed?: boolean;
}

export function BrandLogo({ collapsed = false }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#047857] shadow-md shadow-emerald-950/40 ring-1 ring-teal-300/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 17 L9 12 L13 15 L20 6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="9" cy="12" r="1.5" fill="currentColor" />
          <circle cx="13" cy="15" r="1.5" fill="currentColor" />
          <circle cx="20" cy="6" r="1.5" fill="currentColor" />
          <path d="M4 20 H20" strokeLinecap="round" opacity="0.6" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-extrabold tracking-tight text-white">Validación Geomecánica</div>
          <div className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-200/80">
            GEMA · Logueo QA/QC
          </div>
        </div>
      )}
    </div>
  );
}
