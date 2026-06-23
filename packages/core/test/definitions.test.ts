import { describe, expect, it } from 'vitest';
import {
  DefinitionRegistry,
  activeDefinitions,
  headingContextAt,
  headingContextForBlock,
  isDefinitionInScope,
  resolveDefinition,
} from '../src/index.js';
import type { Definition, DocumentNode } from '../src/index.js';

/** Definitions used across the scope tests. */
const gStyle: Definition = {
  id: 'd-gstyle',
  sigil: '#',
  kind: 'style',
  name: 'all',
  description: 'Japanese anime style',
  scope: 'global',
};
const gCorgi: Definition = {
  id: 'd-gcorgi',
  sigil: '@',
  kind: 'character',
  name: 'corgi',
  description: 'a global corgi',
  scope: 'global',
};
const hCorgi: Definition = {
  id: 'd-hcorgi',
  sigil: '@',
  kind: 'character',
  name: 'corgi',
  description: 'an Act 1 corgi',
  scope: 'heading',
  scopeHeadingId: 'h-act1',
};

/**
 * children layout (index → block):
 *   0  H1 "Act 1"       (h-act1)
 *   1  H2 "Subscene"    (h-sub)   nested under h-act1
 *   2  P  p-1                     under [h-act1, h-sub]
 *   3  H1 "Act 2"       (h-act2)  clears h-sub
 *   4  P  p-2                     under [h-act2]
 */
function doc(definitions: Definition[]): DocumentNode {
  return {
    id: 'doc-1',
    pipelineConfig: {},
    definitions,
    children: [
      { type: 'heading', id: 'h-act1', level: 1, text: 'Act 1' },
      { type: 'heading', id: 'h-sub', level: 2, text: 'Subscene' },
      { type: 'paragraph', id: 'p-1', inlines: [] },
      { type: 'heading', id: 'h-act2', level: 1, text: 'Act 2' },
      { type: 'paragraph', id: 'p-2', inlines: [] },
    ],
    meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('DefinitionRegistry', () => {
  const registry = new DefinitionRegistry([gStyle, gCorgi, hCorgi]);

  it('looks up by id', () => {
    expect(registry.get('d-gcorgi')).toBe(gCorgi);
    expect(registry.get('nope')).toBeUndefined();
  });

  it('looks up by sigil + name, case-insensitively, returning all candidates', () => {
    expect(registry.byName('@', 'Corgi')).toEqual([gCorgi, hCorgi]);
    expect(registry.byName('#', 'all')).toEqual([gStyle]);
    expect(registry.byName('@', 'missing')).toEqual([]);
  });

  it('lists globals and all in document order', () => {
    expect(registry.globals()).toEqual([gStyle, gCorgi]);
    expect(registry.all()).toEqual([gStyle, gCorgi, hCorgi]);
  });
});

describe('heading context', () => {
  const d = doc([]);

  it('accumulates nested headings and clears deeper levels', () => {
    expect(headingContextAt(d, 2)).toEqual(['h-act1', 'h-sub']); // p-1
    expect(headingContextAt(d, 4)).toEqual(['h-act2']); // p-2: new H1 cleared h-sub
    expect(headingContextAt(d, 0)).toEqual([]); // before any heading
  });

  it('resolves context for a block by id', () => {
    expect(headingContextForBlock(d, 'p-1')).toEqual(['h-act1', 'h-sub']);
    expect(headingContextForBlock(d, 'p-2')).toEqual(['h-act2']);
    expect(headingContextForBlock(d, 'missing')).toEqual([]);
  });
});

describe('scope membership', () => {
  it('global and local are always in scope; heading depends on ancestry', () => {
    expect(isDefinitionInScope(gCorgi, [])).toBe(true);
    expect(isDefinitionInScope(hCorgi, ['h-act1', 'h-sub'])).toBe(true);
    expect(isDefinitionInScope(hCorgi, ['h-act2'])).toBe(false);
  });
});

describe('resolveDefinition precedence', () => {
  const registry = new DefinitionRegistry([gStyle, gCorgi, hCorgi]);

  it('prefers the heading definition inside its section', () => {
    const inAct1 = headingContextForBlock(doc([]), 'p-1');
    expect(resolveDefinition(registry, '@', 'corgi', inAct1)).toBe(hCorgi);
  });

  it('falls back to global outside the heading section', () => {
    const inAct2 = headingContextForBlock(doc([]), 'p-2');
    expect(resolveDefinition(registry, '@', 'corgi', inAct2)).toBe(gCorgi);
  });

  it('local outranks both heading and global, everywhere', () => {
    const lCorgi: Definition = {
      id: 'd-lcorgi',
      sigil: '@',
      kind: 'character',
      name: 'corgi',
      description: 'a local corgi',
      scope: 'local',
    };
    const reg = new DefinitionRegistry([gCorgi, hCorgi, lCorgi]);
    expect(resolveDefinition(reg, '@', 'corgi', ['h-act1'])).toBe(lCorgi);
    expect(resolveDefinition(reg, '@', 'corgi', [])).toBe(lCorgi);
  });

  it('returns undefined when nothing matches in scope', () => {
    expect(resolveDefinition(registry, '@', 'ghost', ['h-act1'])).toBeUndefined();
  });
});

describe('activeDefinitions', () => {
  const registry = new DefinitionRegistry([gStyle, gCorgi, hCorgi]);

  it('includes globals everywhere and heading defs only within their section', () => {
    expect(activeDefinitions(registry, ['h-act1'])).toEqual([gStyle, gCorgi, hCorgi]);
    expect(activeDefinitions(registry, ['h-act2'])).toEqual([gStyle, gCorgi]);
  });
});
