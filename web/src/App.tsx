import { useEffect } from 'react';
import { DefinitionChips } from './components/DefinitionChips';
import { Editor } from './editor/Editor';
import { useStore } from './store';

export function App() {
  const load = useStore((s) => s.load);
  const loaded = useStore((s) => s.loaded);
  const title = useStore((s) => s.doc?.meta.title ?? 'Untitled');
  const generateAll = useStore((s) => s.generateAll);
  const anyBusy = useStore((s) => Object.values(s.busy).some(Boolean));

  useEffect(() => {
    void load();
  }, [load]);

  if (!loaded) {
    return <div className="loading">Loading Shotlist…</div>;
  }

  return (
    <div className="app">
      <div className="topbar">
        <span className="brand">♥ Shotlist</span>
        <span className="doc-title">{title}</span>
        <span className="spacer" />
        <button className="primary" disabled={anyBusy} onClick={() => void generateAll('image')}>
          ▶ Generate all
        </button>
        <a href="/api/export/json">
          <button className="ghost">Export</button>
        </a>
      </div>
      <div className="body">
        <div className="doc-scroll">
          <div className="doc">
            <DefinitionChips />
            <Editor />
          </div>
        </div>
      </div>
    </div>
  );
}
