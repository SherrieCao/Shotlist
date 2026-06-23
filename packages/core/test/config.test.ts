import { describe, expect, it } from 'vitest';
import { resolveModel, resolvePipelineConfig } from '../src/index.js';
import type { DocumentNode, ShotInline, StepModelRef } from '../src/index.js';

const ref = (model: string): StepModelRef => ({ providerId: 'p', model });

function shot(overrides?: Partial<ShotInline>): ShotInline {
  return {
    id: 'shot-1',
    type: 'shot',
    promptText: 'a shot',
    variants: [{ id: 'v1' }],
    activeVariant: 0,
    status: 'idle',
    ...overrides,
  };
}

/** Doc with a nested heading containing the shot, so all tiers are exercisable. */
function doc(opts: {
  docConfig?: DocumentNode['pipelineConfig'];
  headingConfig?: Record<string, StepModelRef>;
  shotOverride?: ShotInline['modelOverride'];
}): DocumentNode {
  return {
    id: 'doc-1',
    pipelineConfig: opts.docConfig ?? {},
    definitions: [],
    children: [
      { type: 'heading', id: 'h-1', level: 1, text: 'Act', pipelineConfig: opts.headingConfig },
      {
        type: 'paragraph',
        id: 'p-1',
        inlines: [shot(opts.shotOverride ? { modelOverride: opts.shotOverride } : undefined)],
      },
    ],
    meta: { createdAt: '2026-06-23T00:00:00.000Z', updatedAt: '2026-06-23T00:00:00.000Z' },
  };
}

describe('resolveModel precedence', () => {
  it('falls back to the built-in default', () => {
    expect(resolveModel(doc({}), 'shot-1', 'image')).toEqual({
      providerId: 'flux',
      model: 'flux-kontext-pro',
    });
  });

  it('document config beats the default', () => {
    const d = doc({ docConfig: { image: ref('doc-image') } });
    expect(resolveModel(d, 'shot-1', 'image')).toEqual(ref('doc-image'));
  });

  it('heading config beats document config', () => {
    const d = doc({ docConfig: { image: ref('doc-image') }, headingConfig: { image: ref('heading-image') } });
    expect(resolveModel(d, 'shot-1', 'image')).toEqual(ref('heading-image'));
  });

  it('per-shot override beats everything', () => {
    const d = doc({
      docConfig: { image: ref('doc-image') },
      headingConfig: { image: ref('heading-image') },
      shotOverride: { image: ref('shot-image') },
    });
    expect(resolveModel(d, 'shot-1', 'image')).toEqual(ref('shot-image'));
  });

  it('resolves each step independently', () => {
    const d = doc({ docConfig: { image: ref('doc-image') } });
    const resolved = resolvePipelineConfig(d, 'shot-1');
    expect(resolved.image).toEqual(ref('doc-image'));
    expect(resolved.video).toEqual({ providerId: 'veo', model: 'veo-3-fast' }); // default
  });
});
