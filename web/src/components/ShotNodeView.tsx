import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { useState } from 'react';
import { STATUS_LABEL } from '../format';
import { findShotInDoc, useStore } from '../store';
import { ShotPreviewPopover } from './ShotPreviewPopover';

/**
 * A shot line: a small inline preview chip (first frame) at the start with the
 * prompt flowing beside it, a status dot, and hover generate buttons. Video is
 * disabled until a first frame exists. Clicking the chip opens the dual-pane
 * popover (first frame + video).
 */
export function ShotNodeView({ node }: NodeViewProps) {
  const shotId = node.attrs.shotId as string;
  const shot = useStore((s) => findShotInDoc(s.doc, shotId));
  const generateShot = useStore((s) => s.generateShot);
  const busy = useStore((s) => s.busy[shotId] ?? false);

  const [open, setOpen] = useState(false);

  const variant = shot?.variants[shot.activeVariant];
  const preview = variant?.imageUrl;
  const hasVideo = Boolean(variant?.videoUrl);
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
        {hasVideo && <span className="shot-play">▶</span>}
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
          disabled={busy || !preview}
          title={preview ? '' : 'Generate the first frame (Image) first'}
          onMouseDown={(e) => {
            e.preventDefault();
            void generateShot(shotId, 'video');
          }}
        >
          Video
        </button>
      </span>

      {open && <ShotPreviewPopover shotId={shotId} onClose={() => setOpen(false)} />}
    </NodeViewWrapper>
  );
}
