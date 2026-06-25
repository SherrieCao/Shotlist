import { describe, expect, it, vi } from 'vitest';
import {
  DefinitionRegistry,
  IMAGE_REWRITER_SYSTEM,
  VIDEO_REWRITER_SYSTEM,
  buildStructuredPrompt,
  compileShot,
  rewritePrompt,
} from '../src/index.js';
import type { Definition, DocumentNode, ShotInline, TextCompletionFn } from '../src/index.js';

const hedgehog: Definition = {
  id: 'd-hh',
  sigil: '@',
  kind: 'character',
  name: 'Hedgehog',
  description: 'a cute hedgehog in a white shirt',
  scope: 'local',
};
const bus: Definition = {
  id: 'd-bus',
  sigil: '@',
  kind: 'ingredient',
  name: 'bus',
  description: 'London red bus',
  scope: 'local',
};
const threeD: Definition = {
  id: 'd-3d',
  sigil: '#',
  kind: 'style',
  name: '3D',
  description: '3D animation style',
  scope: 'local',
};
const animeAll: Definition = {
  id: 'd-anime',
  sigil: '#',
  kind: 'style',
  name: 'all',
  description: 'Japanese anime style',
  scope: 'global',
};

const shot: ShotInline = {
  id: 'shot-1',
  type: 'shot',
  promptText: '@Hedgehog driving his @bus #3D',
  variants: [{ id: 'v1' }],
  activeVariant: 0,
  status: 'idle',
};

function doc(definitions: Definition[]): DocumentNode {
  return {
    id: 'doc-1',
    pipelineConfig: {},
    definitions,
    children: [{ type: 'paragraph', id: 'p-1', inlines: [shot] }],
    meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('buildStructuredPrompt', () => {
  it('emits DESCRIPTION + a DEFINITIONS line per referenced definition', () => {
    const d = doc([hedgehog, bus, threeD]);
    const structured = buildStructuredPrompt(d, new DefinitionRegistry(d.definitions), 'shot-1');
    expect(structured).toBe(
      [
        'DESCRIPTION: @Hedgehog driving his @bus #3D',
        'DEFINITIONS:',
        'Character @Hedgehog = a cute hedgehog in a white shirt',
        'Ingredient @bus = London red bus',
        'Style #3D = 3D animation style',
      ].join('\n'),
    );
  });

  it('includes ambient global definitions (#all) even when not referenced', () => {
    const d = doc([hedgehog, animeAll]);
    const structured = buildStructuredPrompt(d, new DefinitionRegistry(d.definitions), 'shot-1');
    expect(structured).toContain('Style #all = Japanese anime style');
  });

  it('omits the DEFINITIONS block when there are no definitions', () => {
    const d = doc([]);
    const structured = buildStructuredPrompt(d, new DefinitionRegistry(d.definitions), 'shot-1');
    expect(structured).toBe('DESCRIPTION: @Hedgehog driving his @bus #3D');
  });

  it('applies a definition referenced in an ancestor heading to that section only', () => {
    const noir: Definition = {
      id: 'd-noir',
      sigil: '#',
      kind: 'style',
      name: 'noir',
      description: 'high-contrast film noir',
      scope: 'local',
    };
    const mk = (id: string, text: string): ShotInline => ({
      id,
      type: 'shot',
      promptText: text,
      variants: [{ id: `${id}-v` }],
      activeVariant: 0,
      status: 'idle',
    });
    const d: DocumentNode = {
      id: 'doc-h',
      pipelineConfig: {},
      definitions: [noir],
      children: [
        { type: 'paragraph', id: 'p-a', inlines: [mk('s1', 'before')] },
        { type: 'heading', id: 'h-2', level: 1, text: 'Act 2 #noir' },
        { type: 'paragraph', id: 'p-b', inlines: [mk('s2', 'inside')] },
        { type: 'heading', id: 'h-3', level: 1, text: 'Act 3' },
        { type: 'paragraph', id: 'p-c', inlines: [mk('s3', 'after')] },
      ],
      meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
    };
    const reg = new DefinitionRegistry(d.definitions);
    expect(buildStructuredPrompt(d, reg, 's1')).not.toContain('#noir'); // before the heading
    expect(buildStructuredPrompt(d, reg, 's2')).toContain('Style #noir = high-contrast film noir'); // in Act 2
    expect(buildStructuredPrompt(d, reg, 's3')).not.toContain('#noir'); // Act 3, out of scope
  });
});

describe('rewritePrompt', () => {
  it('uses the image vs video system prompt per target', async () => {
    const seen: string[] = [];
    const fake: TextCompletionFn = async ({ system }) => {
      seen.push(system);
      return 'rewritten';
    };
    await rewritePrompt('image', { structured: 'X' }, fake);
    await rewritePrompt('video', { structured: 'X' }, fake);
    expect(seen[0]).toBe(IMAGE_REWRITER_SYSTEM);
    expect(seen[1]).toBe(VIDEO_REWRITER_SYSTEM);
  });
});

describe('compileShot', () => {
  it('produces structured + imageRefs and no rewritten prompt without a rewrite fn', async () => {
    const d = doc([hedgehog, bus, threeD]);
    const compiled = await compileShot(d, 'shot-1');
    expect(compiled.user).toBe('@Hedgehog driving his @bus #3D');
    expect(compiled.structured).toContain('DESCRIPTION:');
    expect(compiled.imageRefs).toEqual([]); // no visual definitions, no preceding shot
    expect(compiled.rewritten).toBeUndefined();
  });

  it('invokes the injected rewrite fn with the structured prompt', async () => {
    const d = doc([hedgehog]);
    const rewrite = vi.fn<TextCompletionFn>(async ({ prompt }) => `polished: ${prompt.split('\n')[0]}`);
    const compiled = await compileShot(d, 'shot-1', { rewrite, target: 'image' });
    expect(rewrite).toHaveBeenCalledOnce();
    expect(compiled.rewritten).toBe('polished: DESCRIPTION: @Hedgehog driving his @bus #3D');
  });

  it('throws for an unknown shot id', async () => {
    await expect(compileShot(doc([]), 'ghost')).rejects.toThrow(/shot not found/);
  });
});
