import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { PreviewPopover } from './PreviewPopover';

const MENTION_KINDS = ['character', 'scene', 'ingredient', 'frame'];
const HASHTAG_KINDS = ['style', 'camera', 'composition', 'ambience'];

/**
 * A definition line, built into the document flow:
 *   [Character ▾]  @corgi  =  [🖼 preview]  a cute corgi…
 * The type pill opens a small menu (sigil/kind/scope); @name is an inline
 * input; the description is editable (NodeViewContent); the preview chip shows
 * the definition's visual (from the store) with a generate control.
 */
export function DefinitionNodeView({ node, updateAttributes }: NodeViewProps) {
  const definitionId = node.attrs.definitionId as string;
  const sigil = node.attrs.sigil === '#' ? '#' : '@';
  const kind = String(node.attrs.kind ?? '');
  const name = String(node.attrs.name ?? '');
  const scope = String(node.attrs.scope ?? 'global');
  const kinds = sigil === '@' ? MENTION_KINDS : HASHTAG_KINDS;

  const def = useStore((s) => s.doc?.definitions.find((d) => d.id === definitionId));
  const generateDefinition = useStore((s) => s.generateDefinition);
  const setDefinitionVisual = useStore((s) => s.setDefinitionVisual);
  const busy = useStore((s) => s.busy[definitionId] ?? false);
  const preview = def?.visual?.find((v) => v.imageUrl)?.imageUrl;

  const [menu, setMenu] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Local draft so typing the name doesn't fire a PM transaction per keystroke
  // (which can remount the NodeView and drop the input's caret). Commit on blur.
  const [nameDraft, setNameDraft] = useState(name);
  useEffect(() => setNameDraft(name), [name]);

  return (
    <NodeViewWrapper className={`def-line ${sigil === '@' ? 'mention' : 'hashtag'}`}>
      <span className="def-pill" contentEditable={false}>
        <button className="def-pill-btn" onClick={() => setMenu((v) => !v)}>
          {kind} ▾
        </button>
        {menu && (
          <span className="def-menu" onMouseLeave={() => setMenu(false)}>
            <select
              value={sigil}
              onChange={(e) => {
                const s = e.target.value;
                updateAttributes({ sigil: s, kind: s === '@' ? 'character' : 'style' });
              }}
            >
              <option value="@">@ mention</option>
              <option value="#"># hashtag</option>
            </select>
            <select value={kind} onChange={(e) => updateAttributes({ kind: e.target.value })}>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <select
              value={scope === 'global' ? 'global' : 'local'}
              title="global = whole document · local = only where you reference it (in a shot, or in a heading to cover that section)"
              onChange={(e) => updateAttributes({ scope: e.target.value })}
            >
              <option value="global">global</option>
              <option value="local">local</option>
            </select>
          </span>
        )}
      </span>

      <span className="def-name" contentEditable={false}>
        <span className="def-sigil">{sigil}</span>
        <input
          className="def-name-input"
          value={nameDraft}
          size={Math.max(nameDraft.length, 4)}
          onChange={(e) => setNameDraft(e.target.value)}
          onBlur={() => {
            if (nameDraft !== name) updateAttributes({ name: nameDraft });
          }}
        />
      </span>

      <span className="def-eq" contentEditable={false}>
        =
      </span>

      {/* Visual preview only for @mentions (nouns). #hashtags are text-only qualities. */}
      {sigil === '@' && (
        <span className="def-preview" contentEditable={false}>
          <button
            className="def-preview-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              setPreviewOpen((v) => !v);
            }}
          >
            {preview ? (
              <img src={preview} alt="definition preview" />
            ) : (
              <span className="def-preview-add">{busy ? '…' : '+ preview'}</span>
            )}
          </button>
          {previewOpen && (
            <PreviewPopover
              imageUrl={preview}
              busy={busy}
              onRegenerate={() => void generateDefinition(definitionId)}
              onFeedback={(text) => void generateDefinition(definitionId, text)}
              onUpload={(uri) => setDefinitionVisual(definitionId, uri)}
              onClose={() => setPreviewOpen(false)}
            />
          )}
        </span>
      )}

      <NodeViewContent className="def-desc" as="span" />
    </NodeViewWrapper>
  );
}
