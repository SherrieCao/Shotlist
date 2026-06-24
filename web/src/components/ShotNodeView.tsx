import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { STATUS_LABEL } from '../format';
import { findShotInDoc, useStore } from '../store';

/**
 * Inline shot: thumbnail + the editable prompt sentence beside it, with a status
 * dot and hover-revealed generate buttons. Variants/status come from the store
 * (by shotId); the promptText is the node's editable content (NodeViewContent).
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
    <NodeViewWrapper className="shot-block" data-shot-id={shotId}>
      <div className="shot-thumb" contentEditable={false}>
        {preview ? <img src={preview} alt="shot preview" /> : <span className="shot-thumb-empty">shot</span>}
      </div>
      <div className="shot-main">
        <NodeViewContent className="shot-prompt" />
        <div className="shot-meta" contentEditable={false}>
          <span className={`status ${status}`}>
            <span className="dot" />
            {STATUS_LABEL[status]}
          </span>
          <span className="shot-actions">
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
        </div>
      </div>
    </NodeViewWrapper>
  );
}
