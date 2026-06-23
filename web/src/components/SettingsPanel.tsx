import { useState } from 'react';
import { useStore } from '../store';

const KEYS: { id: string; label: string }[] = [
  { id: 'gemini', label: 'Gemini (text)' },
  { id: 'flux', label: 'Flux (image)' },
  { id: 'veo', label: 'Veo (video)' },
  { id: 'runway', label: 'Runway (video)' },
];

function KeyField({ id, label }: { id: string; label: string }) {
  const status = useStore((s) => s.settings[id] ?? 'not set');
  const setKey = useStore((s) => s.setKey);
  const [value, setValue] = useState('');

  return (
    <div className="field">
      <label>
        {label}
        <span className={`key-status ${status === 'set' ? 'set' : 'not set'}`}>{status}</span>
      </label>
      <div style={{ display: 'flex', gap: 'var(--s-1)' }}>
        <input
          type="password"
          value={value}
          placeholder="paste key…"
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          disabled={!value}
          onClick={async () => {
            await setKey(id, value);
            setValue('');
          }}
        >
          Set
        </button>
      </div>
    </div>
  );
}

export function SettingsPanel() {
  const providers = useStore((s) => s.providers);
  return (
    <div>
      <h2>Settings</h2>
      {KEYS.map((k) => (
        <KeyField key={k.id} {...k} />
      ))}
      <p className="hint">
        Keys are write-only: they are stored on the server and never sent back to the browser. Until a real key is
        set, every provider falls back to the keyless Mock.
      </p>
      <h2 style={{ marginTop: 'var(--s-6)' }}>Providers</h2>
      {providers.map((p, i) => (
        <div key={i} className="hint" style={{ marginBottom: 'var(--s-1)' }}>
          <strong>{p.id}</strong> · {p.modality} · {p.models.join(', ')}
        </div>
      ))}
    </div>
  );
}
