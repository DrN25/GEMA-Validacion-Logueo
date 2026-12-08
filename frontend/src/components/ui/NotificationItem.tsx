import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, Info, ShieldAlert, X } from 'lucide-react';
import type { NotificationType } from '../../store/useValidationStore';

interface NotificationProps {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  onClose: (id: number) => void;
}

const TYPE_STYLES: Record<NotificationType, string> = {
  success:
    'border-emerald-500/35 bg-white/95 text-emerald-800 dark:bg-[#08121A]/95 dark:text-emerald-300 shadow-emerald-950/15',
  error:
    'border-rose-500/35 bg-white/95 text-rose-800 dark:bg-[#08121A]/95 dark:text-rose-300 shadow-rose-950/15',
  warning:
    'border-amber-500/40 bg-white/95 text-amber-800 dark:bg-[#08121A]/95 dark:text-amber-300 shadow-amber-950/15',
  info:
    'border-teal-500/35 bg-white/95 text-teal-800 dark:bg-[#08121A]/95 dark:text-teal-300 shadow-teal-950/15',
};

const ICONS: Record<NotificationType, typeof CheckCircle> = {
  success: CheckCircle,
  error: ShieldAlert,
  warning: AlertTriangle,
  info: Info,
};

export function NotificationItem({ id, type, title, message, onClose }: NotificationProps) {
  const [isHovered, setIsHovered] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isHovered) {
      timerRef.current = setTimeout(() => {
        onClose(id);
      }, 3500);
    } else if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isHovered, id, onClose]);

  const Icon = ICONS[type];

  return (
    <div
      role="status"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`pointer-events-auto flex w-full items-center justify-between gap-4 rounded-xl border p-4 shadow-2xl backdrop-blur-md transition-all duration-300 hover:scale-[1.02] ${TYPE_STYLES[type]}`}
    >
      <div className="flex items-start gap-3">
        <Icon size={16} className="mt-0.5 shrink-0" />
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider">{title}</p>
          <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-300">
            {message}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onClose(id)}
        aria-label="Cerrar notificación"
        className="shrink-0 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white"
      >
        <X size={14} />
      </button>
    </div>
  );
}
