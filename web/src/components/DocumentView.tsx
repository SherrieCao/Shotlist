import type { BlockNode, ParagraphNode } from '@shotlist/core';
import { renderRefs } from '../format';
import { useStore } from '../store';
import { Editable } from './Editable';
import { InsertRow } from './InsertRow';
import { ShotCard } from './ShotCard';

function Paragraph({ block }: { block: ParagraphNode }) {
  const setTextRun = useStore((s) => s.setTextRun);
  const generateParagraph = useStore((s) => s.generateParagraph);
  const busy = useStore((s) => s.busy[block.id] ?? false);
  const hasShots = block.inlines.some((i) => i.type === 'shot');

  return (
    <div className="para">
      <p style={{ margin: 0 }}>
        {block.inlines.map((inline) => {
          switch (inline.type) {
            case 'text':
              return (
                <Editable
                  key={inline.id}
                  as="span"
                  className="text-run"
                  text={inline.text}
                  onCommit={(t) => setTextRun(block.id, inline.id, t)}
                >
                  {renderRefs(inline.text)}
                </Editable>
              );
            case 'shot':
              return <ShotCard key={inline.id} shot={inline} />;
            case 'ref':
              return (
                <span key={inline.id} className={`ref ${inline.sigil === '@' ? 'mention' : 'hashtag'}`}>
                  {inline.sigil}
                  {inline.name}
                </span>
              );
            case 'audio':
              return (
                <span key={inline.id} className="audio-chip">
                  ♪ {inline.description}
                </span>
              );
          }
        })}
      </p>
      {hasShots && (
        <div style={{ marginTop: 'var(--s-2)' }}>
          <button className="ghost" disabled={busy} onClick={() => generateParagraph(block.id, 'image')}>
            ▶ Generate sequence (images)
          </button>{' '}
          <button className="ghost" disabled={busy} onClick={() => generateParagraph(block.id, 'video')}>
            video
          </button>
        </div>
      )}
    </div>
  );
}

function Block({ block }: { block: BlockNode }) {
  const setHeadingText = useStore((s) => s.setHeadingText);
  if (block.type === 'heading') {
    return (
      <Editable
        as={`h${block.level}`}
        className="block"
        text={block.text}
        onCommit={(t) => setHeadingText(block.id, t)}
      />
    );
  }
  return <Paragraph block={block} />;
}

export function DocumentView() {
  const doc = useStore((s) => s.doc);
  if (!doc) return null;
  return (
    <div className="doc-scroll">
      <div className="doc">
        {doc.children.map((block) => (
          <div key={block.id}>
            <Block block={block} />
            <InsertRow afterBlockId={block.id} />
          </div>
        ))}
      </div>
    </div>
  );
}
