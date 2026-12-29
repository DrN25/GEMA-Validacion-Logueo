import { useEffect } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { SectionWorkspace } from './components/section/SectionWorkspace';
import { CompatibleChartsModal } from './components/ui/CompatibleChartsModal';
import { NotificationItem } from './components/ui/NotificationItem';
import { useValidationStore } from './store/useValidationStore';

export default function App() {
  const notifications = useValidationStore((s) => s.notifications);
  const dismissNotification = useValidationStore((s) => s.dismissNotification);
  const initLocalSync = useValidationStore((s) => s.initLocalSync);

  useEffect(() => initLocalSync(), [initLocalSync]);

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg-app)] text-slate-100 transition-colors">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          <SectionWorkspace />
        </main>
      </div>

      <CompatibleChartsModal />

      <div
        aria-live="polite"
        className="pointer-events-none fixed right-6 top-20 z-[110] flex w-80 max-w-sm flex-col gap-3 sm:w-96"
      >
        {notifications.slice(-3).map((n) => (
          <NotificationItem
            key={n.id}
            id={n.id}
            type={n.type}
            title={n.title}
            message={n.message}
            onClose={dismissNotification}
          />
        ))}
      </div>
    </div>
  );
}
