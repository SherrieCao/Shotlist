import { describe, expect, it } from 'vitest';
import {
  BUILTIN_DEFAULTS,
  DEFAULT_VARIANT_COUNT,
  isAudio,
  isDefinitionBlock,
  isHeading,
  isParagraph,
  isRefInline,
  isShot,
  isTextRun,
} from '../src/index.js';
import type {
  DocumentNode,
  Inline,
  MentionDefinition,
  ShotInline,
} from '../src/index.js';

/** A small but representative document: one heading, one definition, one paragraph mixing every inline kind. */
function sampleDoc(): DocumentNode {
  const corgi: MentionDefinition = {
    id: 'def-corgi',
    sigil: '@',
    kind: 'character',
    name: 'corgi',
    description: 'a cute corgi with golden-brown and white fur',
    scope: 'global',
  };

  const shot: ShotInline = {
    id: 'shot-1',
    type: 'shot',
    promptText: '@corgi arrives at the airport with luggage',
    variants: [{ id: 'var-1' }],
    activeVariant: 0,
    status: 'idle',
  };

  return {
    id: 'doc-1',
    pipelineConfig: {},
    definitions: [corgi],
    children: [
      { type: 'heading', id: 'h-1', level: 2, text: 'Departure' },
      {
        type: 'paragraph',
        id: 'p-1',
        inlines: [
          { type: 'text', id: 't-1', text: 'Our hero ' },
          { type: 'ref', id: 'r-1', sigil: '@', name: 'corgi' },
          { type: 'text', id: 't-2', text: ' sets off. ' },
          shot,
          { type: 'audio', id: 'a-1', audioKind: 'sfx', description: 'rolling suitcase' },
        ],
      },
    ],
    meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('AST guards', () => {
  const doc = sampleDoc();

  it('discriminates block nodes', () => {
    const [heading, paragraph] = doc.children;
    expect(isHeading(heading!)).toBe(true);
    expect(isParagraph(heading!)).toBe(false);
    expect(isParagraph(paragraph!)).toBe(true);

    if (isHeading(heading!)) {
      expect(heading.level).toBe(2);
      expect(heading.text).toBe('Departure');
    }
  });

  it('discriminates definition blocks', () => {
    const block = { type: 'definition', id: 'db-1', definitionId: 'def-corgi' } as const;
    expect(isDefinitionBlock(block)).toBe(true);
    expect(isHeading(block)).toBe(false);
    expect(isParagraph(block)).toBe(false);
  });

  it('discriminates inline nodes', () => {
    const paragraph = doc.children[1]!;
    if (!isParagraph(paragraph)) throw new Error('expected paragraph');
    const inlines: Inline[] = paragraph.inlines;

    expect(inlines.filter(isTextRun)).toHaveLength(2);
    expect(inlines.filter(isRefInline)).toHaveLength(1);
    expect(inlines.filter(isShot)).toHaveLength(1);
    expect(inlines.filter(isAudio)).toHaveLength(1);

    const shot = inlines.find(isShot);
    expect(shot?.status).toBe('idle');
    expect(shot?.variants).toHaveLength(1);

    const ref = inlines.find(isRefInline);
    expect(ref?.sigil).toBe('@');
    expect(ref?.name).toBe('corgi');
  });
});

describe('built-in config defaults', () => {
  it('matches the paper defaults', () => {
    expect(BUILTIN_DEFAULTS.agent.model).toBe('gemini-2.5-flash');
    expect(BUILTIN_DEFAULTS.image).toEqual({ providerId: 'flux', model: 'flux-1.1-pro' });
    expect(BUILTIN_DEFAULTS.imageEdit).toEqual({ providerId: 'flux', model: 'flux-kontext-pro' });
    expect(BUILTIN_DEFAULTS.video).toEqual({ providerId: 'veo', model: 'veo-3-fast' });
  });

  it('defaults to 3 variants per shot', () => {
    expect(DEFAULT_VARIANT_COUNT).toBe(3);
  });
});
