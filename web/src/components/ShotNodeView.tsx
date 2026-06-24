import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { useState } from 'react';
import { STATUS_LABEL } from '../format';
import { findShotInDoc, useStore } from '../store';
import { PreviewPopover } from './PreviewPopover';

/**
 * A shot line: a small inline preview chip at the start with the prompt text
 * flowing beside it, plus a status dot and hover-revealed generate buttons.
 * Clicking the chip opens the preview popover (regenerate / feedback / variants).
 */
export function ShotNodeView({ node }: NodeViewProps) {
  const shotId = node.attrs.shotId as string;
  const shot = useStore((s) => findShotInDoc(s.doc, shotId));
  const generateShot = useStore((s) => s.generateShot);
  const regenerateShot = useStore((s) => s.regenerateShot);
  const setActiveVariant = useStore((s) => s.setActiveVariant);
  const busy = useStore((s) => s.busy[shotId] ?? false);

  const [open, setOpen] = useState(false);

  const variant = shot?.variants[shot.activeVariant];
  const preview = variant?.imageUrl;
  const status = shot?.status ?? 'idle';

  return (
    <NodeViewWrapper className={`shot-line ${status}`} data-shot-id={shotId}>
      <span
        className="shot-chip"
        contentEditable={false}
        title={STATUS_LABEL[status]}
        onMouseDown={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
      >
        {preview ? <img src={preview} alt="shot preview" /> : <span className="shot-chip-empty">▦</span>}
        <span className="shot-dot" />
      </span>

      <NodeViewContent className="shot-text" as="span" />

      <span className="shot-tools" contentEditable={false}>
        <button
          disabled={busy}
          onMouseDown={(e) => {
            e.preventDefault();
            void generateShot(shotId, 'image');
          }}
        >
          Image
        </button>
        <button
          disabled={busy}
          onMouseDown={(e) => {
            e.preventDefault();
            void generateShot(shotId, 'video');
          }}
        >
          Video
        </button>
      </span>

      {open && (
        <PreviewPopover
          imageUrl={preview}
          busy={busy}
          variants={
            shot
              ? { count: shot.variants.length, active: shot.activeVariant, onSelect: (i) => setActiveVariant(shotId, i) }
              : undefined
          }
          onRegenerate={() => void regenerateShot(shotId, 'image')}
          onFeedback={(text) => void regenerateShot(shotId, 'image', text)}
          onClose={() => setOpen(false)}
        />
      )}
    </NodeViewWrapper>
  );
}
