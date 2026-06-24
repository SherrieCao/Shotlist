import { BUILTIN_DEFAULTS, type PipelineConfig } from '@shotlist/core';
import { useState } from 'react';
import { useStore } from '../store';

const STEPS: { key: keyof PipelineConfig; label: string; modality: 'text' | 'image' | 'video' }[] = [
  { key: 'agent', label: 'Agent', modality: 'text' },
  { key: 'rewriteImage', label: 'Image prompt rewrite', modality: 'text' },
  { key: 'rewriteVideo', label: 'Video prompt rewrite', modality: 'text' },
  { key: 'image', label: 'Image · text→image', modality: 'image' },
  { key: 'imageEdit', label: 'Image · with reference', modality: 'image' },
  { key: 'video', label: 'Video generation', modality: 'video' },
];

// Common video-model presets (fidelity + length). Free choice still allowed.
const VIDEO_PRESETS: { match: string; resolutions: string[]; durations: string[] }[] = [
  { match: 'seedance', resolutions: ['480p', '720p'], durations: ['4', '5', '6', '8', '10', '12', '15'] },
  { match: 'kling', resolutions: ['720p', '1080p'], durations: ['5', '10'] },
  { match: 'veo', resolutions: ['720p', '1080p'], durations: ['4', '6', '8'] },
  { match: 'hailuo', resolutions: ['512p', '768p'], durations: ['6', '10'] },
  { match: 'wan', resolutions: ['480p', '720p'], durations: ['5'] },
];
const GENERIC_VIDEO_PRESET = { resolutions: ['480p', '720p', '1080p'], durations: ['4', '5', '8', '10'] };

function videoPreset(model: string) {
  const m = model.toLowerCase();
  return VIDEO_PRESETS.find((p) => m.includes(p.match)) ?? GENERIC_VIDEO_PRESET;
}

function VideoOutput() {
  const videoModel = useStore((s) => s.doc?.pipelineConfig.video?.model ?? '');
  const resolution = useStore((s) => s.videoResolution);
  const duration = useStore((s) => s.videoDuration);
  const setRes = useStore((s) => s.setVideoResolution);
  const setDur = useStore((s) => s.setVideoDuration);

  const preset = videoPreset(videoModel);
  const resolutions = preset.resolutions.includes(resolution) ? preset.resolutions : [resolution, ...preset.resolutions];
  const durations = preset.durations.includes(duration) ? preset.durations : [duration, ...preset.durations];

  return (
    <div className="set-step-row">
      <label>Fidelity · length</label>
      <div className="set-step-controls">
        <select value={resolution} onChange={(e) => setRes(e.target.value)}>
          {resolutions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select value={duration} onChange={(e) => setDur(e.target.value)}>
          {durations.map((d) => (
            <option key={d} value={d}>
              {d}s
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function ProviderKeys() {
  const catalog = useStore((s) => s.catalog);
  const settings = useStore((s) => s.settings);
  const setKey = useStore((s) => s.setKey);
  const [selectedId, setSelectedId] = useState('');
  const [value, setValue] = useState('');

  const selected = selectedId || catalog[0]?.id || '';
  const status = settings[selected] ?? 'not set';
  const keyed = catalog.filter((p) => settings[p.id] === 'set');

  const save = async () => {
    if (!value || !selected) return;
    await setKey(selected, value);
    setValue('');
  };

  return (
    <>
      <div className="key-add">
        <select value={selected} onChange={(e) => setSelectedId(e.target.value)}>
          {catalog.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.hosting ? ' · hosting' : ''}
            </option>
          ))}
        </select>
        <input
          type="password"
          placeholder="paste API key…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void save();
          }}
        />
        <button disabled={!value} onClick={() => void save()}>
          Save
        </button>
        <span className={`key-status ${status === 'set' ? 'set' : 'unset'}`}>{status}</span>
      </div>
      {keyed.length > 0 && (
        <div className="key-list">
          {keyed.map((p) => (
            <span key={p.id} className="key-chip">
              ✓ {p.name}
            </span>
          ))}
        </div>
      )}
    </>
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
  const options = keyed.map((p) => ({ id: p.id, name: p.name }));
  const suggestions = catalog.find((p) => p.id === providerId)?.models[step.modality] ?? [];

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
            const first = catalog.find((p) => p.id === pid)?.models[step.modality]?.[0] ?? '';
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
          placeholder={providerId ? def.model : 'pick a provider first'}
          value={model}
          disabled={!providerId}
          onChange={(e) => providerId && setStepModel(step.key, { providerId, model: e.target.value })}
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
          Pick a provider, paste its API key, and Save. Keys are stored on the server and never sent back to the
          browser. Until a real key is set, generation runs on the keyless Mock.
        </p>
        <ProviderKeys />

        <h3>Models per step</h3>
        <p className="hint">Pick a provider (needs a key) and a model — choose a suggestion or type any model name.</p>
        {STEPS.map((s) => (
          <StepRow key={s.key} step={s} />
        ))}

        <h3>Video output</h3>
        <p className="hint">Presets follow the selected video model; passed to the model when it supports them.</p>
        <VideoOutput />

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
