import { describe, expect, it } from 'vitest';
import type { DocumentNode, ShotInline } from '@shotlist/core';
import { coreToTiptap, tiptapToCore, type PMDoc } from './convert';

function doc(): DocumentNode {
  const shot: ShotInline = {
    type: 'shot',
    id: 'shot-1',
    promptText: '@corgi waits',
    variants: [{ id: 'shot-1-v0', imageUrl: 'corgi.png' }],
    activeVariant: 0,
    status: 'image-ready',
  };
  return {
    id: 'doc-1',
    pipelineConfig: {},
    definitions: [
      { id: 'd-corgi', sigil: '@', kind: 'character', name: 'corgi', description: 'a corgi', scope: 'global' },
    ],
    children: [
      { type: 'heading', id: 'h-1', level: 1, text: 'Demo' },
      {
        type: 'paragraph',
        id: 'p-1',
        inlines: [
          { type: 'text', id: 't-1', text: 'Hello ' },
          shot,
          { type: 'audio', id: 'a-1', audioKind: 'music', description: 'soft piano' },
        ],
      },
    ],
    meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('coreToTiptap', () => {
  it('flattens headings, prose, and inline shots into top-level blocks', () => {
    const pm = coreToTiptap(doc());
    expect(pm.content.map((n) => n.type)).toEqual(['heading', 'paragraph', 'shot', 'paragraph']);
    const shotNode = pm.content[2]!;
    expect(shotNode.attrs?.shotId).toBe('shot-1');
    expect(shotNode.content?.[0]?.text).toBe('@corgi waits');
    // the trailing audio becomes its own paragraph (after the shot split)
    expect(pm.content[3]?.content?.[0]?.type).toBe('audio');
  });
});

describe('tiptapToCore', () => {
  it('round-trips shot id, promptText, and merges variants/status from prev', () => {
    const prev = doc();
    const restored = tiptapToCore(coreToTiptap(prev), prev);

    const shot = restored.children
      .filter((b) => b.type === 'paragraph')
      .flatMap((b) => (b.type === 'paragraph' ? b.inlines : []))
      .find((i) => i.type === 'shot');

    expect(shot).toMatchObject({
      id: 'shot-1',
      promptText: '@corgi waits',
      status: 'image-ready',
    });
    expect(shot?.type === 'shot' && shot.variants[0]?.imageUrl).toBe('corgi.png');
    expect(restored.definitions).toEqual(prev.definitions);
  });

  it('gives a new shot a fresh idle variant', () => {
    const prev = doc();
    const pm: PMDoc = {
      type: 'doc',
      content: [{ type: 'shot', attrs: { shotId: 'shot-new' }, content: [{ type: 'text', text: 'a new shot' }] }],
    };
    const restored = tiptapToCore(pm, prev);
    const shot = restored.children[0]?.type === 'paragraph' ? restored.children[0].inlines[0] : undefined;
    expect(shot).toMatchObject({ id: 'shot-new', status: 'idle' });
    expect(shot?.type === 'shot' && shot.variants).toHaveLength(1);
  });

  it('preserves heading level and text', () => {
    const restored = tiptapToCore(coreToTiptap(doc()), doc());
    expect(restored.children[0]).toMatchObject({ type: 'heading', level: 1, text: 'Demo' });
  });
});
