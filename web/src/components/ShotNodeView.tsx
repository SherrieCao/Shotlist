import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { STATUS_LABEL } from '../format';
import { findShotInDoc, useStore } from '../store';

/**
 * A shot line: a small inline preview chip at the start with the prompt text
 * flowing beside it, plus a status dot and hover-revealed generate buttons.
 * Variants/status come from the store (by shotId); the promptText is the node's
 * editable content (NodeViewContent).
 */
export function ShotNodeView({ node }: NodeViewProps) {
  const shotId = node.attrs.shotId as string;
  const shot = useStore((s) => findShotInDoc(s.doc, shotId));
  const generateShot = useStore((s) => s.generateShot);
  const busy = useStore((s) => s.busy[shotId] ?? false);

  const variant = shot?.variants[shot.activeVariant];
  const preview = variant?.imageUrl;
  const status = shot?.status ?? 'idle';

  return (
    <NodeViewWrapper className={`shot-line ${status}`} data-shot-id={shotId}>
      <span className="shot-chip" contentEditable={false} title={STATUS_LABEL[status]}>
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
    </NodeViewWrapper>
  );
}
