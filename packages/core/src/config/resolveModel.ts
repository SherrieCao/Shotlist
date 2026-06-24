/**
 * Pipeline model resolution (ARCHITECTURE §6).
 *
 * Resolves which model runs a given step for a given shot, by precedence:
 *
 *   per-shot override  >  heading-scoped  >  document  >  built-in default
 *
 * Deliberately the same precedence shape as definition scoping (§4.2), so
 * model selection and asset selection feel identical. Pure.
 */

import { isHeading } from '../ast/guards.js';
import type { DocumentNode, HeadingNode, NodeId } from '../ast/types.js';
import { headingContextAt } from '../definitions/scope.js';
import { locateShot } from '../resolve/references.js';
import { BUILTIN_DEFAULTS } from './types.js';
import type { PipelineConfig, PipelineStep, StepModelRef } from './types.js';

/** Maps a pipeline step to its config object key. */
const STEP_KEY: Record<PipelineStep, keyof PipelineConfig> = {
  agent: 'agent',
  'rewrite-image': 'rewriteImage',
  'rewrite-video': 'rewriteVideo',
  image: 'image',
  'image-edit': 'imageEdit',
  video: 'video',
};

function headingById(doc: DocumentNode, id: NodeId): HeadingNode | undefined {
  const block = doc.children.find((b) => b.id === id);
  return block && isHeading(block) ? block : undefined;
}

/** Resolve the model for one step of one shot, applying the precedence chain. */
export function resolveModel(
  doc: DocumentNode,
  shotId: NodeId,
  step: PipelineStep,
): StepModelRef {
  const key = STEP_KEY[step];
  const location = locateShot(doc, shotId);

  // 1. per-shot override
  const perShot = location?.shot.modelOverride?.[key];
  if (perShot) return perShot;

  // 2. heading-scoped — most specific (deepest) heading wins
  if (location) {
    const ancestry = headingContextAt(doc, location.blockIndex); // shallow → deep
    for (let i = ancestry.length - 1; i >= 0; i--) {
      const ref = headingById(doc, ancestry[i]!)?.pipelineConfig?.[key];
      if (ref) return ref;
    }
  }

  // 3. document
  const docRef = doc.pipelineConfig[key];
  if (docRef) return docRef;

  // 4. built-in default
  return BUILTIN_DEFAULTS[key];
}

/** Resolve every step's model for a shot. */
export function resolvePipelineConfig(
  doc: DocumentNode,
  shotId: NodeId,
): Required<PipelineConfig> {
  return {
    agent: resolveModel(doc, shotId, 'agent'),
    rewriteImage: resolveModel(doc, shotId, 'rewrite-image'),
    rewriteVideo: resolveModel(doc, shotId, 'rewrite-video'),
    image: resolveModel(doc, shotId, 'image'),
    imageEdit: resolveModel(doc, shotId, 'image-edit'),
    video: resolveModel(doc, shotId, 'video'),
  };
}
