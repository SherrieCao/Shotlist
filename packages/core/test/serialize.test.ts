import { describe, expect, it } from 'vitest';
import { SerializationError, parseProject, serializeProject, validateDocument } from '../src/index.js';
import type { DocumentNode } from '../src/index.js';

/** A document exercising every node kind, optional field, and config tier. */
function richDoc(): DocumentNode {
  return {
    id: 'doc-1',
    pipelineConfig: { image: { providerId: 'flux', model: 'flux-kontext-pro' } },
    definitions: [
      {
        id: 'd-corgi',
        sigil: '@',
        kind: 'character',
        name: 'corgi',
        description: 'a cute corgi',
        scope: 'global',
        visual: [{ id: 'cv', imageUrl: 'corgi.png' }],
      },
      { id: 'd-noir', sigil: '#', kind: 'style', name: 'noir', description: 'film noir', scope: 'heading', scopeHeadingId: 'h-1' },
    ],
    children: [
      { type: 'heading', id: 'h-1', level: 2, text: 'Act 1', scopedDefs: ['d-noir'], pipelineConfig: { video: { providerId: 'veo', model: 'veo-3' } } },
      {
        type: 'paragraph',
        id: 'p-1',
        inlines: [
          { type: 'text', id: 't-1', text: 'Once, ' },
          { type: 'ref', id: 'r-1', sigil: '@', name: 'corgi' },
          {
            type: 'shot',
            id: 's-1',
            promptText: '@corgi waits',
            variants: [
              {
                id: 'v-1',
                imageUrl: 'a.png',
                videoUrl: 'a.mp4',
                usedPrompt: { user: '@corgi waits', structured: 'DESCRIPTION: ...', imageRefs: ['corgi.png'], rewritten: 'A corgi waiting.' },
              },
            ],
            activeVariant: 0,
            status: 'video-ready',
            modelOverride: { image: { providerId: 'flux', model: 'flux-kontext-max' } },
          },
          { type: 'audio', id: 'a-1', audioKind: 'sfx', description: 'wind' },
        ],
      },
    ],
    meta: { title: 'Demo', createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('serialize / parse round-trip', () => {
  it('preserves a rich document exactly', () => {
    const doc = richDoc();
    expect(parseProject(serializeProject(doc))).toEqual(doc);
  });

  it('wraps in a versioned envelope', () => {
    const json = JSON.parse(serializeProject(richDoc())) as { schemaVersion: number; document: unknown };
    expect(json.schemaVersion).toBe(1);
    expect(json.document).toBeTruthy();
  });

  it('accepts a bare document too', () => {
    const doc = richDoc();
    expect(parseProject(JSON.stringify(doc))).toEqual(doc);
  });

  it('round-trips a definition block placed in the children flow', () => {
    const doc = richDoc();
    doc.children.unshift({ type: 'definition', id: 'db-corgi', definitionId: 'd-corgi' });
    expect(parseProject(serializeProject(doc))).toEqual(doc);
  });
});

describe('validation', () => {
  it('rejects invalid JSON', () => {
    expect(() => parseProject('{not json')).toThrow(SerializationError);
  });

  it('reports the path to a bad field', () => {
    const doc = richDoc() as unknown as Record<string, unknown>;
    (doc.children as unknown[])[0] = { type: 'heading', id: 'h', level: 9, text: 'x' };
    expect(() => validateDocument(doc)).toThrow(/children\[0\]\.level/);
  });

  it('rejects an illegal definition sigil/kind pairing field', () => {
    const bad = { ...richDoc(), definitions: [{ id: 'd', sigil: '#', kind: 'character', name: 'x', description: 'y', scope: 'local' }] };
    expect(() => validateDocument(bad)).toThrow(/definitions\[0\]\.kind/);
  });

  it('rejects a heading-scoped definition without scopeHeadingId', () => {
    const bad = {
      ...richDoc(),
      definitions: [{ id: 'd', sigil: '@', kind: 'character', name: 'x', description: 'y', scope: 'heading' }],
    };
    expect(() => validateDocument(bad)).toThrow(/scopeHeadingId/);
  });

  it('rejects a shot with no variants', () => {
    const doc = richDoc() as unknown as { children: { inlines?: { type: string; variants?: unknown[] }[] }[] };
    const shot = doc.children[1]!.inlines!.find((i) => i.type === 'shot')!;
    shot.variants = [];
    expect(() => validateDocument(doc)).toThrow(/at least one variant/);
  });

  it('rejects an unsupported schemaVersion', () => {
    expect(() => parseProject(JSON.stringify({ schemaVersion: 99, document: richDoc() }))).toThrow(/schemaVersion/);
  });
});
