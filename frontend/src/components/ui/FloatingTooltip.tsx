import { createPortal } from 'react-dom';
import type { HoverPointState } from '../../types/validation';

interface FloatingTooltipProps {
  hover: HoverPointState | null;
  darkMode: boolean;
}

const TONE_CLASS: Record<NonNullable<HoverPointState['lines'][number]['tone']>, { dark: string; light: string }> = {
  default: { dark: 'text-[#E6F0EE]', light: 'text-[#0F172A]' },
  emerald: { dark: 'text-[#34D399]', light: 'text-[#047857]' },
  amber: { dark: 'text-[#FBBF24]', light: 'text-[#B45309]' },
  rose: { dark: 'text-[#FB7185]', light: 'text-[#BE123C]' },
  cyan: { dark: 'text-[#2DD4BF]', light: 'text-[#0F766E]' },
};

export function FloatingTooltip({ hover, darkMode }: FloatingTooltipProps) {
  if (!hover || typeof document === 'undefined') return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const cardWidth = 286;
  const approxHeight = 52 + hover.lines.length * 22;

  const left = hover.clientX + 16 + cardWidth > vw ? Math.max(12, hover.clientX - cardWidth - 14) : hover.clientX + 16;
  const top = hover.clientY + 14 + approxHeight > vh ? Math.max(12, hover.clientY - approxHeight - 10) : hover.clientY + 14;

  return createPortal(
    <div
      role="tooltip"
      style={{
        position: 'fixed',
        left,
        top,
        width: cardWidth,
        borderColor: hover.borderColor ?? (darkMode ? '#2DD4BF' : '#047857'),
      }}
      className={`pointer-events-none z-[120] rounded-xl border-2 px-3.5 py-2.5 shadow-xl backdrop-blur-md transition-opacity duration-75 ${
        darkMode
          ? 'bg-[#08121A]/95 text-[#E6F0EE] shadow-black/60'
          : 'bg-white/95 text-[#0F172A] shadow-slate-900/15'
      }`}
    >
      <div
        className={`mb-1.5 border-b pb-1 text-xs font-bold tracking-tight ${
          darkMode ? 'border-[#16303D] text-white' : 'border-[#D3E4E1] text-[#0B313B]'
        }`}
      >
        {hover.title}
      </div>
      <div className="space-y-1 text-[11px]">
        {hover.lines.map((line, idx) => {
          const tone = line.tone ?? 'default';
          const cls = darkMode ? TONE_CLASS[tone].dark : TONE_CLASS[tone].light;
          return (
            <div key={idx} className="flex items-center justify-between gap-3">
              <span className={darkMode ? 'text-[#94A3B8]' : 'text-[#475569]'}>{line.label}</span>
              <span className={`font-mono font-semibold tabular-nums ${cls}`}>{line.value}</span>
            </div>
          );
        })}
      </div>
    </div>,
    document.body
  );
}
