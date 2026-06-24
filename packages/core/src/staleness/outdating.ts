/**
 * Staleness / outdating (ARCHITECTURE §4.4).
 *
 * Pure logic that keeps "the document is the source of truth" honest: a shot's
 * generated output is valid only while its inputs are unchanged. We capture
 * those inputs as a fingerprint; when it changes, the shot is outdated.
 *
 * Because a shot's fingerprint includes its *resolved* model (§6), a per-shot
 * model-override change shifts only that shot's fingerprint — so it outdates
 * only that shot, never the whole document.
 */

import { isParagraph, isShot } from '../ast/guards.js';
import type { DocumentNode, NodeId } from '../ast/types.js';
import { resolveModel } from '../config/resolveModel.js';
import { DefinitionRegistry } from '../definitions/registry.js';
import { buildStructuredPrompt, effectiveDefinitions } from '../compile/structured.js';

/** Every shot id in the document, in document order. */
export function collectShotIds(doc: DocumentNode): NodeId[] {
  const ids: NodeId[] = [];
  for (const block of doc.children) {
    if (!isParagraph(block)) continue;
    for (const inline of block.inlines) {
      if (isShot(inline)) ids.push(inline.id);
    }
  }
  return ids;
}

/**
 * A deterministic fingerprint of everything that determines a shot's output:
 * its structured prompt (which folds in promptText + every effective
 * definition's description) and its resolved generation models.
 */
export function shotFingerprint(doc: DocumentNode, shotId: NodeId): string {
  const registry = new DefinitionRegistry(doc.definitions);
  const structured = buildStructuredPrompt(doc, registry, shotId);
  const models = {
    rewriteImage: resolveModel(doc, shotId, 'rewrite-image'),
    rewriteVideo: resolveModel(doc, shotId, 'rewrite-video'),
    image: resolveModel(doc, shotId, 'image'),
    imageEdit: resolveModel(doc, shotId, 'image-edit'),
    video: resolveModel(doc, shotId, 'video'),
  };
  return JSON.stringify({ structured, models });
}

/** Fingerprints for every shot, keyed by id. */
export function documentFingerprints(doc: DocumentNode): Map<NodeId, string> {
  const map = new Map<NodeId, string>();
  for (const id of collectShotIds(doc)) map.set(id, shotFingerprint(doc, id));
  return map;
}

/**
 * Shots whose inputs changed between two document versions → should be marked
 * `outdated`. Only shots present in both are compared; new shots are not
 * "stale", and removed shots are irrelevant.
 */
export function diffOutdated(before: DocumentNode, after: DocumentNode): NodeId[] {
  const beforeFps = documentFingerprints(before);
  const outdated: NodeId[] = [];
  for (const id of collectShotIds(after)) {
    const prev = beforeFps.get(id);
    if (prev !== undefined && prev !== shotFingerprint(after, id)) outdated.push(id);
  }
  return outdated;
}

/**
 * Shots that depend on a given definition (it is referenced by, or ambient in
 * scope for, the shot). Useful for highlighting impact when a definition is
 * edited, without needing a before-snapshot.
 */
export function dependentShots(doc: DocumentNode, definitionId: NodeId): NodeId[] {
  const registry = new DefinitionRegistry(doc.definitions);
  const dependents: NodeId[] = [];
  for (const id of collectShotIds(doc)) {
    if (effectiveDefinitions(doc, registry, id).some((d) => d.id === definitionId)) {
      dependents.push(id);
    }
  }
  return dependents;
}
