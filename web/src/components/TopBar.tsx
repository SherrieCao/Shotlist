import { useStore } from '../store';

export function TopBar() {
  const title = useStore((s) => s.doc?.meta.title ?? 'Untitled');
  const panel = useStore((s) => s.panel);
  const setPanel = useStore((s) => s.setPanel);
  const generateAll = useStore((s) => s.generateAll);
  const anyBusy = useStore((s) => Object.values(s.busy).some(Boolean));

  return (
    <div className="topbar">
      <span className="brand">Shotlist</span>
      <span className="doc-title">{title}</span>
      <span className="spacer" />
      <button className="primary" disabled={anyBusy} onClick={() => generateAll('image')}>
        ▶ Generate all
      </button>
      <a href="/api/export/json">
        <button className="ghost">Export JSON</button>
      </a>
      <button className={panel === 'definitions' ? '' : 'ghost'} onClick={() => setPanel('definitions')}>
        Definitions
      </button>
      <button className={panel === 'settings' ? '' : 'ghost'} onClick={() => setPanel('settings')}>
        Settings
      </button>
    </div>
  );
}
