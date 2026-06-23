import { describe, expect, it } from 'vitest';
import { collectShotIds, dependentShots, diffOutdated } from '../src/index.js';
import type { Definition, DocumentNode, ShotInline, StepModelRef } from '../src/index.js';

const corgi: Definition = {
  id: 'd-corgi',
  sigil: '@',
  kind: 'character',
  name: 'corgi',
  description: 'a cute corgi',
  scope: 'global',
};

function shot(id: string, promptText: string, extra?: Partial<ShotInline>): ShotInline {
  return {
    id,
    type: 'shot',
    promptText,
    variants: [{ id: `${id}-v` }],
    activeVariant: 0,
    status: 'video-ready',
    ...extra,
  };
}

function doc(definitions: Definition[], shots: ShotInline[]): DocumentNode {
  return {
    id: 'doc-1',
    pipelineConfig: {},
    definitions,
    children: [{ type: 'paragraph', id: 'p-1', inlines: shots }],
    meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('collectShotIds', () => {
  it('lists every shot in document order', () => {
    const d = doc([], [shot('s1', 'a'), shot('s2', 'b')]);
    expect(collectShotIds(d)).toEqual(['s1', 's2']);
  });
});

describe('diffOutdated', () => {
  it('flags a shot whose prompt text changed', () => {
    const before = doc([], [shot('s1', '@corgi waits'), shot('s2', 'a train passes')]);
    const after = doc([], [shot('s1', '@corgi runs'), shot('s2', 'a train passes')]);
    expect(diffOutdated(before, after)).toEqual(['s1']);
  });

  it("flags every shot using a definition whose description changed", () => {
    const before = doc([corgi], [shot('s1', '@corgi waits'), shot('s2', 'no refs here')]);
    const after = doc(
      [{ ...corgi, description: 'a fluffy corgi' }],
      [shot('s1', '@corgi waits'), shot('s2', 'no refs here')],
    );
    // s1 references @corgi; s2 still picks up the ambient global change too.
    expect(diffOutdated(before, after)).toEqual(['s1', 's2']);
  });

  it('a per-shot model override change outdates only that shot', () => {
    const override: StepModelRef = { providerId: 'p', model: 'special' };
    const before = doc([], [shot('s1', 'one'), shot('s2', 'two')]);
    const after = doc([], [shot('s1', 'one', { modelOverride: { image: override } }), shot('s2', 'two')]);
    expect(diffOutdated(before, after)).toEqual(['s1']);
  });

  it('reports nothing when inputs are unchanged', () => {
    const d = doc([corgi], [shot('s1', '@corgi waits')]);
    expect(diffOutdated(d, structuredCloneDoc(d))).toEqual([]);
  });
});

describe('dependentShots', () => {
  it('lists shots that reference or ambiently depend on a definition', () => {
    const local: Definition = { ...corgi, scope: 'local' };
    const d = doc([local], [shot('s1', '@corgi waits'), shot('s2', 'unrelated')]);
    expect(dependentShots(d, 'd-corgi')).toEqual(['s1']); // local: only the referencing shot
  });
});

/** Deep clone without relying on Date/global structuredClone availability nuances. */
function structuredCloneDoc(d: DocumentNode): DocumentNode {
  return JSON.parse(JSON.stringify(d)) as DocumentNode;
}
