import { useEffect } from 'react';
import { AgentSidebar } from './components/AgentSidebar';
import { Toolbar } from './components/Toolbar';
import { Editor } from './editor/Editor';
import { useStore } from './store';

export function App() {
  const load = useStore((s) => s.load);
  const loaded = useStore((s) => s.loaded);
  const title = useStore((s) => s.doc?.meta.title ?? 'Untitled');
  const generateAll = useStore((s) => s.generateAll);
  const anyBusy = useStore((s) => Object.values(s.busy).some(Boolean));
  const agentOpen = useStore((s) => s.agentOpen);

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
        <Toolbar />
      </div>
      <div className="body">
        <div className="doc-scroll">
          <div className="doc">
            <Editor />
          </div>
        </div>
        {agentOpen && <AgentSidebar />}
      </div>
    </div>
  );
}
