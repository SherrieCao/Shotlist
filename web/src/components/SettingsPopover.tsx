import { BUILTIN_DEFAULTS, type PipelineConfig } from '@shotlist/core';
import { useState } from 'react';
import type { CatalogProvider } from '../api';
import { useStore } from '../store';

const STEPS: { key: keyof PipelineConfig; label: string; modality: 'text' | 'image' | 'video' }[] = [
  { key: 'agent', label: 'Agent', modality: 'text' },
  { key: 'rewriteImage', label: 'Image prompt rewrite', modality: 'text' },
  { key: 'rewriteVideo', label: 'Video prompt rewrite', modality: 'text' },
  { key: 'image', label: 'Image generation', modality: 'image' },
  { key: 'video', label: 'Video generation', modality: 'video' },
];

function KeyRow({ provider }: { provider: CatalogProvider }) {
  const status = useStore((s) => s.settings[provider.id] ?? 'not set');
  const setKey = useStore((s) => s.setKey);
  const [value, setValue] = useState('');

  return (
    <div className="set-key-row">
      <div className="set-key-head">
        <span className="set-key-name">
          {provider.name}
          {provider.hosting && <span className="badge">hosting</span>}
        </span>
        <span className={`key-status ${status === 'set' ? 'set' : 'unset'}`}>{status}</span>
      </div>
      <div className="set-key-input">
        <input type="password" placeholder="paste key…" value={value} onChange={(e) => setValue(e.target.value)} />
        <button
          disabled={!value}
          onClick={async () => {
            await setKey(provider.id, value);
            setValue('');
          }}
        >
          Save
        </button>
      </div>
    </div>
  );
}

function StepRow({ step }: { step: (typeof STEPS)[number] }) {
  const catalog = useStore((s) => s.catalog);
  const settings = useStore((s) => s.settings);
  const ref = useStore((s) => s.doc?.pipelineConfig[step.key]);
  const setStepModel = useStore((s) => s.setStepModel);

  const def = BUILTIN_DEFAULTS[step.key];
  const providerId = ref?.providerId ?? '';
  const model = ref?.model ?? '';

  const keyed = catalog.filter((p) => (p.models[step.modality]?.length ?? 0) > 0 && settings[p.id] === 'set');
  const options = [{ id: 'mock', name: 'Mock (keyless)' }, ...keyed.map((p) => ({ id: p.id, name: p.name }))];
  const suggestions =
    providerId === 'mock' ? ['mock'] : (catalog.find((p) => p.id === providerId)?.models[step.modality] ?? []);

  return (
    <div className="set-step-row">
      <label>{step.label}</label>
      <div className="set-step-controls">
        <select
          value={providerId}
          onChange={(e) => {
            const pid = e.target.value;
            if (!pid) {
              setStepModel(step.key, undefined);
              return;
            }
            const first =
              pid === 'mock' ? 'mock' : (catalog.find((p) => p.id === pid)?.models[step.modality]?.[0] ?? '');
            setStepModel(step.key, { providerId: pid, model: model || first });
          }}
        >
          <option value="">default ({def.providerId})</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
          {providerId && !options.some((o) => o.id === providerId) && (
            <option value={providerId}>{providerId} (no key)</option>
          )}
        </select>
        <input
          list={`models-${step.key}`}
          placeholder={def.model}
          value={model}
          onChange={(e) =>
            setStepModel(
              step.key,
              providerId
                ? { providerId, model: e.target.value }
                : e.target.value
                  ? { providerId: 'mock', model: e.target.value }
                  : undefined,
            )
          }
        />
        <datalist id={`models-${step.key}`}>
          {suggestions.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </div>
    </div>
  );
}

export function SettingsPopover() {
  const toggle = useStore((s) => s.toggleSettings);
  const catalog = useStore((s) => s.catalog);
  const showCost = useStore((s) => s.showCost);
  const toggleCost = useStore((s) => s.toggleCost);
  const newProject = useStore((s) => s.newProject);
  const importProject = useStore((s) => s.importProject);

  return (
    <div className="settings-overlay" onMouseDown={toggle}>
      <div className="settings-pop" onMouseDown={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <span className="title">Settings</span>
          <button className="icon-btn close" title="Close" onClick={toggle}>
            ✕
          </button>
        </div>

        <h3>Provider keys</h3>
        <p className="hint">
          Keys are stored on the server and never sent back to the browser. Until a real key is set, every provider
          runs on the keyless Mock.
        </p>
        {catalog.map((p) => (
          <KeyRow key={p.id} provider={p} />
        ))}

        <h3>Models per step</h3>
        <p className="hint">Pick a provider (needs a key) and a model — choose a suggestion or type any model name.</p>
        {STEPS.map((s) => (
          <StepRow key={s.key} step={s} />
        ))}

        <h3>Display</h3>
        <label className="toggle">
          <input type="checkbox" checked={showCost} onChange={toggleCost} /> Cost monitor
        </label>

        <h3>Project</h3>
        <div className="settings-proj">
          <button
            onClick={() => {
              if (confirm('Start a new, empty project? Local edits are replaced.')) newProject();
            }}
          >
            New
          </button>
          <label className="file-btn">
            Load JSON
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const parsed = JSON.parse(await file.text()) as { document?: unknown };
                  importProject((parsed.document ?? parsed) as never);
                } catch {
                  alert('Invalid project JSON');
                }
              }}
            />
          </label>
          <a href="/api/export/json">
            <button>Export</button>
          </a>
        </div>
      </div>
    </div>
  );
}
