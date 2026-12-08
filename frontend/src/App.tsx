import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { SectionWorkspace } from './components/section/SectionWorkspace';

export default function App() {
  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg-app)] text-slate-100 transition-colors">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          <SectionWorkspace />
        </main>
      </div>
    </div>
  );
}
