import { describe, expect, it } from 'vitest';
import {
  DefinitionRegistry,
  locateShot,
  parseReferences,
  referencedDefinitions,
  resolveShotReferences,
  selectImageRefs,
} from '../src/index.js';
import type { Definition, DocumentNode, ParagraphNode, ShotInline } from '../src/index.js';

const corgi: Definition = {
  id: 'd-corgi',
  sigil: '@',
  kind: 'character',
  name: 'corgi',
  description: 'a cute corgi',
  scope: 'global',
  visual: [{ id: 'cv', imageUrl: 'corgi.png' }],
};
const airport: Definition = {
  id: 'd-airport',
  sigil: '@',
  kind: 'scene',
  name: 'airport',
  description: 'a small regional airport',
  scope: 'global',
};
const filmNoir: Definition = {
  id: 'd-noir',
  sigil: '#',
  kind: 'style',
  name: 'filmNoir',
  description: 'high-contrast film noir',
  scope: 'global',
};

const shotA: ShotInline = {
  id: 'shot-a',
  type: 'shot',
  promptText: '@corgi waits on the platform',
  variants: [{ id: 'va', imageUrl: 'shotA.png' }],
  activeVariant: 0,
  status: 'image-ready',
};
const shotB: ShotInline = {
  id: 'shot-b',
  type: 'shot',
  promptText: '@corgi at the @airport #filmNoir, @corgi again',
  variants: [{ id: 'vb' }],
  activeVariant: 0,
  status: 'idle',
};

function doc(): DocumentNode {
  const paragraph: ParagraphNode = { type: 'paragraph', id: 'p-1', inlines: [shotA, shotB] };
  return {
    id: 'doc-1',
    pipelineConfig: {},
    definitions: [corgi, airport, filmNoir],
    children: [paragraph],
    meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('parseReferences', () => {
  it('extracts @ and # tokens with positions, ignoring plain text', () => {
    const refs = parseReferences('A @corgi at @airport #filmNoir #3D.');
    expect(refs.map((r) => r.raw)).toEqual(['@corgi', '@airport', '#filmNoir', '#3D']);
    expect(refs[0]).toMatchObject({ sigil: '@', name: 'corgi', start: 2 });
    expect(refs[3]).toMatchObject({ sigil: '#', name: '3D' });
  });

  it('returns nothing for text without references', () => {
    expect(parseReferences('just a plain sentence')).toEqual([]);
  });
});

describe('locateShot', () => {
  it('finds a shot with its paragraph and block index', () => {
    const loc = locateShot(doc(), 'shot-b');
    expect(loc?.paragraph.id).toBe('p-1');
    expect(loc?.blockIndex).toBe(0);
    expect(loc?.shot.id).toBe('shot-b');
  });

  it('returns undefined for a missing shot', () => {
    expect(locateShot(doc(), 'nope')).toBeUndefined();
  });
});

describe('resolveShotReferences / referencedDefinitions', () => {
  const d = doc();
  const registry = new DefinitionRegistry(d.definitions);

  it('resolves each token to its definition', () => {
    const resolved = resolveShotReferences(d, registry, 'shot-b');
    expect(resolved.map((r) => r.definition?.id)).toEqual([
      'd-corgi',
      'd-airport',
      'd-noir',
      'd-corgi',
    ]);
  });

  it('dedupes to distinct definitions in first-occurrence order', () => {
    expect(referencedDefinitions(d, registry, 'shot-b')).toEqual([corgi, airport, filmNoir]);
  });

  it('marks dangling references as unresolved', () => {
    const lonely: DocumentNode = {
      ...d,
      children: [
        {
          type: 'paragraph',
          id: 'p-x',
          inlines: [{ ...shotB, id: 'shot-x', promptText: '@ghost appears' }],
        },
      ],
    };
    const resolved = resolveShotReferences(lonely, registry, 'shot-x');
    expect(resolved[0]?.definition).toBeUndefined();
  });
});

describe('selectImageRefs', () => {
  const d = doc();
  const registry = new DefinitionRegistry(d.definitions);

  it('includes referenced definition previews and the preceding shot image (continuity)', () => {
    // shot-b references @corgi (corgi.png) and is preceded by shot-a (shotA.png).
    expect(selectImageRefs(d, registry, 'shot-b')).toEqual(['corgi.png', 'shotA.png']);
  });

  it('has no preceding-shot image for the first shot', () => {
    expect(selectImageRefs(d, registry, 'shot-a')).toEqual(['corgi.png']);
  });

  it('appends implicit refs and caps the total', () => {
    const refs = selectImageRefs(d, registry, 'shot-b', {
      implicitRefs: ['x1.png', 'x2.png', 'x3.png', 'x4.png'],
      maxReferenceImages: 4,
    });
    expect(refs).toHaveLength(4);
    expect(refs).toEqual(['corgi.png', 'shotA.png', 'x1.png', 'x2.png']);
  });
});
