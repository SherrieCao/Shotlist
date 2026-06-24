import type { DocumentNode } from '@shotlist/core';
import { useEffect, useState } from 'react';
import { useStore } from '../store';

interface Frame {
  id: string;
  image?: string;
}

/** Shots in document order with a generated frame (active variant's image). */
function collectFrames(doc: DocumentNode | null): Frame[] {
  const frames: Frame[] = [];
  for (const block of doc?.children ?? []) {
    if (block.type !== 'paragraph') continue;
    for (const inline of block.inlines) {
      if (inline.type === 'shot') {
        const v = inline.variants[inline.activeVariant];
        if (v?.imageUrl) frames.push({ id: inline.id, image: v.imageUrl });
      }
    }
  }
  return frames;
}

/**
 * Built-in preview player. Mock returns poster frames (not real video), so the
 * "video" is a timed slideshow of the shots' active frames — an honest stand-in
 * until real video providers + FFmpeg stitching land.
 */
export function PreviewPlayer() {
  const doc = useStore((s) => s.doc);
  const toggle = useStore((s) => s.togglePlayer);
  const frames = collectFrames(doc);

  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const safeIdx = frames.length ? idx % frames.length : 0;

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    const t = setTimeout(() => setIdx((i) => (i + 1) % frames.length), 1500);
    return () => clearTimeout(t);
  }, [playing, idx, frames.length]);

  const current = frames[safeIdx];

  return (
    <div className="player-overlay" onMouseDown={toggle}>
      <div className="player" onMouseDown={(e) => e.stopPropagation()}>
        <div className="player-head">
          <span className="title">Preview</span>
          <button className="icon-btn close" title="Close" onClick={toggle}>
            ✕
          </button>
        </div>

        <div className="player-stage">
          {current?.image ? (
            <img src={current.image} alt="preview frame" />
          ) : (
            <span className="player-empty">No generated shots yet — generate some, then press play.</span>
          )}
        </div>

        <div className="player-controls">
          <button disabled={!frames.length} onClick={() => setPlaying((p) => !p)}>
            {playing ? '❚❚ Pause' : '▶ Play'}
          </button>
          <span className="player-pos">{frames.length ? `${safeIdx + 1} / ${frames.length}` : '0 / 0'}</span>
        </div>

        <div className="player-strip">
          {frames.map((f, i) => (
            <button
              key={f.id}
              className={`player-seg ${i === safeIdx ? 'active' : ''}`}
              onClick={() => {
                setIdx(i);
                setPlaying(false);
              }}
            >
              <img src={f.image} alt="" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
