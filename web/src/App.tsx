import { useEffect } from 'react';
import { DefinitionsPanel } from './components/DefinitionsPanel';
import { DocumentView } from './components/DocumentView';
import { SettingsPanel } from './components/SettingsPanel';
import { TopBar } from './components/TopBar';
import { useStore } from './store';

export function App() {
  const load = useStore((s) => s.load);
  const loaded = useStore((s) => s.loaded);
  const panel = useStore((s) => s.panel);

  useEffect(() => {
    void load();
  }, [load]);

  if (!loaded) {
    return <div style={{ padding: 'var(--s-12)', color: 'var(--text-soft)' }}>Loading Shotlist…</div>;
  }

  return (
    <div className="app">
      <TopBar />
      <div className="body">
        <DocumentView />
        <aside className="panel">{panel === 'definitions' ? <DefinitionsPanel /> : <SettingsPanel />}</aside>
      </div>
    </div>
  );
}
