import { describe, expect, it } from 'vitest';
import type { Definition, DocumentNode, ShotInline } from '@shotlist/core';
import { coreToTiptap, tiptapToCore, type PMDoc } from './convert';

const corgi: Definition = {
  id: 'd-corgi',
  sigil: '@',
  kind: 'character',
  name: 'corgi',
  description: 'a cute corgi',
  scope: 'global',
  visual: [{ id: 'cv', imageUrl: 'corgi.png' }],
};

function doc(): DocumentNode {
  const shot: ShotInline = {
    type: 'shot',
    id: 'shot-1',
    promptText: '@corgi waits',
    variants: [{ id: 'shot-1-v0', imageUrl: 'shot.png' }],
    activeVariant: 0,
    status: 'image-ready',
  };
  return {
    id: 'doc-1',
    pipelineConfig: {},
    definitions: [corgi],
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
  it('renders block-less definitions at the top, then the body', () => {
    const pm = coreToTiptap(doc());
    expect(pm.content.map((n) => n.type)).toEqual(['definition', 'heading', 'paragraph', 'shot', 'paragraph']);
    const defNode = pm.content[0]!;
    expect(defNode.attrs).toMatchObject({ definitionId: 'd-corgi', sigil: '@', kind: 'character', name: 'corgi' });
    expect(defNode.content?.[0]?.text).toBe('a cute corgi');
  });

  it('renders a positioned definition block in place', () => {
    const d = doc();
    d.children.splice(1, 0, { type: 'definition', id: 'd-corgi', definitionId: 'd-corgi' });
    const pm = coreToTiptap(d);
    // No fallback-top definition now; it appears after the heading where its block sits.
    expect(pm.content.map((n) => n.type)).toEqual(['heading', 'definition', 'paragraph', 'shot', 'paragraph']);
  });
});

describe('tiptapToCore', () => {
  it('turns a definition node into a block + definitions entry, carrying the visual', () => {
    const prev = doc();
    const restored = tiptapToCore(coreToTiptap(prev), prev);

    expect(restored.children[0]).toEqual({ type: 'definition', id: 'd-corgi', definitionId: 'd-corgi' });
    expect(restored.definitions).toHaveLength(1);
    expect(restored.definitions[0]).toMatchObject({ id: 'd-corgi', name: 'corgi', description: 'a cute corgi' });
    expect(restored.definitions[0]?.visual?.[0]?.imageUrl).toBe('corgi.png'); // carried from prev
  });

  it('preserves shot id, promptText, and merged variants/status', () => {
    const prev = doc();
    const restored = tiptapToCore(coreToTiptap(prev), prev);
    const shot = restored.children
      .filter((b) => b.type === 'paragraph')
      .flatMap((b) => (b.type === 'paragraph' ? b.inlines : []))
      .find((i) => i.type === 'shot');
    expect(shot).toMatchObject({ id: 'shot-1', promptText: '@corgi waits', status: 'image-ready' });
    expect(shot?.type === 'shot' && shot.variants[0]?.imageUrl).toBe('shot.png');
  });

  it('keeps a definition interleaved between shots', () => {
    const prev = doc();
    const pm: PMDoc = {
      type: 'doc',
      content: [
        { type: 'shot', attrs: { shotId: 'a' }, content: [{ type: 'text', text: 'first' }] },
        { type: 'definition', attrs: { definitionId: 'd-corgi', sigil: '@', kind: 'character', name: 'corgi' }, content: [{ type: 'text', text: 'a cute corgi' }] },
        { type: 'shot', attrs: { shotId: 'b' }, content: [{ type: 'text', text: 'second' }] },
      ],
    };
    const restored = tiptapToCore(pm, prev);
    expect(restored.children.map((b) => b.type)).toEqual(['paragraph', 'definition', 'paragraph']);
    expect(restored.children[1]).toMatchObject({ type: 'definition', definitionId: 'd-corgi' });
  });

  it('gives a new shot a fresh idle variant', () => {
    const pm: PMDoc = {
      type: 'doc',
      content: [{ type: 'shot', attrs: { shotId: 'shot-new' }, content: [{ type: 'text', text: 'a new shot' }] }],
    };
    const restored = tiptapToCore(pm, doc());
    const shot = restored.children[0]?.type === 'paragraph' ? restored.children[0].inlines[0] : undefined;
    expect(shot).toMatchObject({ id: 'shot-new', status: 'idle' });
  });

  it('binds a heading-scoped definition to the section it sits in', () => {
    const pm: PMDoc = {
      type: 'doc',
      content: [
        // before any heading → heading scope can't bind
        { type: 'definition', attrs: { definitionId: 'd-top', sigil: '#', kind: 'style', name: 'topstyle', scope: 'heading' }, content: [{ type: 'text', text: 'top' }] },
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Act 2' }] },
        // under Act 2 → binds to it
        { type: 'definition', attrs: { definitionId: 'd-noir', sigil: '#', kind: 'style', name: 'noir', scope: 'heading' }, content: [{ type: 'text', text: 'high-contrast noir' }] },
        { type: 'shot', attrs: { shotId: 'a' }, content: [{ type: 'text', text: 'a scene' }] },
      ],
    };
    const restored = tiptapToCore(pm, doc());
    const heading = restored.children.find((b) => b.type === 'heading');
    const headingId = heading?.type === 'heading' ? heading.id : undefined;
    const noir = restored.definitions.find((d) => d.id === 'd-noir');
    const top = restored.definitions.find((d) => d.id === 'd-top');
    expect(headingId).toBeTruthy();
    expect(noir?.scopeHeadingId).toBe(headingId); // bound to Act 2
    expect(top?.scopeHeadingId).toBeUndefined(); // before any heading → unbound
  });
});
