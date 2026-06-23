import { useEffect, useState } from 'react';
import type { ShotInline } from '@shotlist/core';
import { STATUS_LABEL } from '../format';
import { useStore } from '../store';

export function ShotCard({ shot }: { shot: ShotInline }) {
  const setShotPrompt = useStore((s) => s.setShotPrompt);
  const generateShot = useStore((s) => s.generateShot);
  const busy = useStore((s) => s.busy[shot.id] ?? false);

  const [text, setText] = useState(shot.promptText);
  useEffect(() => setText(shot.promptText), [shot.promptText]);

  const variant = shot.variants[shot.activeVariant];
  const preview = variant?.imageUrl;

  return (
    <span className="shot">
      <span className="preview">
        {preview ? <img src={preview} alt="shot preview" /> : 'no preview yet'}
      </span>
      <span className="shot-body">
        <textarea
          className="prompt"
          value={text}
          rows={Math.max(2, Math.ceil(text.length / 34))}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setShotPrompt(shot.id, text)}
        />
        <span className="shot-foot">
          <span className={`status ${shot.status}`}>
            <span className="dot" />
            {STATUS_LABEL[shot.status]}
          </span>
          <span className="shot-controls">
            <button disabled={busy} onClick={() => generateShot(shot.id, 'image')}>
              Image
            </button>
            <button disabled={busy} onClick={() => generateShot(shot.id, 'video')}>
              Video
            </button>
          </span>
        </span>
      </span>
    </span>
  );
}
