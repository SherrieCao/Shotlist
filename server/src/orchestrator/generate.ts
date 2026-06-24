/**
 * Generation orchestrator (ARCHITECTURE §9).
 *
 * Staged per shot: text → image (preview) → video. Compiles each shot with the
 * core (resolving models and reference images), calls the resolved provider via
 * the registry, writes the result back onto the document's active variant, and
 * yields status/variant events for the SSE stream.
 *
 * Paragraph generation runs shots in document order, so each shot's freshly
 * generated image is already on the document when the next shot compiles —
 * giving the core's image-ref selection its preceding-shot continuity for free.
 */

import {
  buildDefinitionPrompt,
  compileShot,
  DefinitionRegistry,
  isParagraph,
  isShot,
  locateShot,
  resolveModel,
  rewritePrompt,
  type DocumentNode,
  type NodeId,
  type ShotInline,
  type ShotStatus,
  type ShotVariant,
  type TextCompletionFn,
} from '@shotlist/core';
import type { ProviderRegistry } from '../providers/registry.js';
import type { ProjectStore } from '../state/project.js';

export type GenKind = 'image' | 'video';

export type GenEvent =
  | { type: 'status'; shotId?: NodeId; definitionId?: NodeId; status: ShotStatus }
  | { type: 'variant'; shotId?: NodeId; definitionId?: NodeId; variantId?: NodeId; imageUrl?: string; videoUrl?: string }
  | { type: 'error'; shotId?: NodeId; definitionId?: NodeId; message: string }
  | { type: 'done' };

export interface GenerateRequest {
  shotId?: NodeId;
  paragraphId?: NodeId;
  definitionId?: NodeId;
  kind: GenKind;
  /** User feedback to steer the generation (folded into the prompt). */
  feedback?: string;
  /** 'add' appends a new variant and makes it active; 'replace' (default) uses the active one. */
  variantMode?: 'add' | 'replace';
  /** Video fidelity (e.g. '720p') — passed to the video model when supported. */
  resolution?: string;
  /** Video length in seconds (e.g. '5') — passed to the video model when supported. */
  duration?: string;
}

interface GenOpts {
  feedback?: string;
  variantMode?: 'add' | 'replace';
  resolution?: string;
  duration?: string;
}

/** Build the rewrite seam for a shot/target using the resolved text model. */
function rewriteFn(
  registry: ProviderRegistry,
  doc: DocumentNode,
  shotId: NodeId,
  target: GenKind,
): TextCompletionFn {
  const ref = resolveModel(doc, shotId, target === 'video' ? 'rewrite-video' : 'rewrite-image');
  const provider = registry.text(ref.providerId);
  return ({ system, prompt }) => provider.complete({ model: ref.model, system, prompt });
}

/** The active variant, creating one if the shot somehow has none. */
function activeVariant(shot: ShotInline): ShotVariant {
  const existing = shot.variants[shot.activeVariant];
  if (existing) return existing;
  const fresh: ShotVariant = { id: `${shot.id}-v0` };
  shot.variants = [fresh];
  shot.activeVariant = 0;
  return fresh;
}

/** Append a fresh variant and make it the active one. */
function addVariant(shot: ShotInline): ShotVariant {
  const fresh: ShotVariant = { id: `${shot.id}-v${shot.variants.length}` };
  shot.variants.push(fresh);
  shot.activeVariant = shot.variants.length - 1;
  return fresh;
}

/** Pick the variant a generation should write into. */
function targetVariant(shot: ShotInline, mode: GenOpts['variantMode']): ShotVariant {
  return mode === 'add' ? addVariant(shot) : activeVariant(shot);
}

async function* generateImage(
  store: ProjectStore,
  registry: ProviderRegistry,
  shotId: NodeId,
  opts: GenOpts = {},
): AsyncGenerator<GenEvent> {
  const doc = store.get();
  const location = locateShot(doc, shotId);
  if (!location) {
    yield { type: 'error', shotId, message: `shot not found: ${shotId}` };
    return;
  }
  const shot = location.shot;
  shot.status = 'generating-image';
  yield { type: 'status', shotId, status: 'generating-image' };

  // Compile first to discover whether this shot has reference images, then pick
  // the text-to-image vs image-to-image model accordingly.
  const compiled = await compileShot(doc, shotId, {
    rewrite: rewriteFn(registry, doc, shotId, 'image'),
    target: 'image',
    maxReferenceImages: 4,
    feedback: opts.feedback,
  });
  const hasRefs = compiled.imageRefs.length > 0;
  const ref = resolveModel(doc, shotId, hasRefs ? 'image-edit' : 'image');
  const provider = registry.image(ref.providerId);
  const result = await provider.generate({
    model: ref.model,
    prompt: compiled.rewritten ?? compiled.structured,
    referenceImages: compiled.imageRefs.slice(0, provider.maxReferenceImages),
  });

  const variant = targetVariant(shot, opts.variantMode);
  variant.imageUrl = result.url;
  variant.usedPrompt = compiled;
  shot.status = 'image-ready';
  yield { type: 'variant', shotId, variantId: variant.id, imageUrl: result.url };
  yield { type: 'status', shotId, status: 'image-ready' };
}

async function* generateVideo(
  store: ProjectStore,
  registry: ProviderRegistry,
  shotId: NodeId,
  opts: GenOpts = {},
): AsyncGenerator<GenEvent> {
  const doc = store.get();
  const location = locateShot(doc, shotId);
  if (!location) {
    yield { type: 'error', shotId, message: `shot not found: ${shotId}` };
    return;
  }
  const shot = location.shot;

  // Video animates an existing first frame — require one (the UI disables the
  // Video action until an image exists). We don't silently generate it here.
  if (!activeVariant(shot).imageUrl) {
    yield { type: 'error', shotId, message: 'generate the first frame (image) before the video' };
    return;
  }

  shot.status = 'generating-video';
  yield { type: 'status', shotId, status: 'generating-video' };

  const ref = resolveModel(doc, shotId, 'video');
  const provider = registry.video(ref.providerId);
  const compiled = await compileShot(doc, shotId, {
    rewrite: rewriteFn(registry, doc, shotId, 'video'),
    target: 'video',
    feedback: opts.feedback,
  });
  const variant = activeVariant(shot);
  // References = the first frame + the shot's definition visuals (for
  // reference-to-video models). The first frame doubles as image-to-video input.
  const referenceImages = [...new Set([variant.imageUrl, ...compiled.imageRefs].filter((u): u is string => Boolean(u)))].slice(0, 4);
  const result = await provider.generate({
    model: ref.model,
    prompt: compiled.rewritten ?? compiled.structured,
    image: variant.imageUrl,
    referenceImages,
    audio: provider.supportsAudio,
    resolution: opts.resolution,
    duration: opts.duration,
  });

  variant.videoUrl = result.url;
  variant.usedPrompt = compiled;
  shot.status = 'video-ready';
  yield { type: 'variant', shotId, variantId: variant.id, videoUrl: result.url };
  yield { type: 'status', shotId, status: 'video-ready' };
}

async function* generateShot(
  store: ProjectStore,
  registry: ProviderRegistry,
  shotId: NodeId,
  kind: GenKind,
  opts: GenOpts = {},
): AsyncGenerator<GenEvent> {
  try {
    if (kind === 'video') {
      yield* generateVideo(store, registry, shotId, opts);
    } else {
      yield* generateImage(store, registry, shotId, opts);
    }
  } catch (err) {
    const location = locateShot(store.get(), shotId);
    if (location) location.shot.status = 'error';
    yield { type: 'status', shotId, status: 'error' };
    yield { type: 'error', shotId, message: (err as Error).message };
  }
}

/** Generate a preview image for a visual definition (prompt = its description). */
async function* generateDefinition(
  store: ProjectStore,
  registry: ProviderRegistry,
  definitionId: NodeId,
  feedback?: string,
): AsyncGenerator<GenEvent> {
  const doc = store.get();
  const def = doc.definitions.find((d) => d.id === definitionId);
  if (!def) {
    yield { type: 'error', definitionId, message: `definition not found: ${definitionId}` };
    return;
  }
  yield { type: 'status', definitionId, status: 'generating-image' };

  try {
    // No shot to resolve against → resolveModel falls through to document/default.
    const ref = resolveModel(doc, definitionId, 'image');
    const provider = registry.image(ref.providerId);

    // Fold in the document-wide (global) qualities so a preview gets the global
    // style/ambience, then rewrite — same treatment shots get.
    const defRegistry = new DefinitionRegistry(doc.definitions);
    let structured = buildDefinitionPrompt(defRegistry, definitionId);
    if (feedback) structured = `${structured}\nFEEDBACK: ${feedback}`;
    const prompt = await rewritePrompt('image', { structured }, rewriteFn(registry, doc, definitionId, 'image'));

    const result = await provider.generate({ model: ref.model, prompt, referenceImages: [] });

    const variant: ShotVariant = {
      id: `${definitionId}-v${def.visual?.length ?? 0}`,
      imageUrl: result.url,
      usedPrompt: { user: def.description || def.name, structured, rewritten: prompt, imageRefs: [] },
    };
    def.visual = [variant];
    yield { type: 'variant', definitionId, imageUrl: result.url };
    yield { type: 'status', definitionId, status: 'image-ready' };
  } catch (err) {
    yield { type: 'status', definitionId, status: 'error' };
    yield { type: 'error', definitionId, message: (err as Error).message };
  }
}

/** Shot ids of a paragraph, in document order. */
function paragraphShotIds(doc: DocumentNode, paragraphId: NodeId): NodeId[] {
  const block = doc.children.find((b) => b.id === paragraphId);
  if (!block || !isParagraph(block)) return [];
  return block.inlines.filter(isShot).map((s) => s.id);
}

/** Run a generation request, yielding events. Mutates the document in the store. */
export async function* runGeneration(
  store: ProjectStore,
  registry: ProviderRegistry,
  req: GenerateRequest,
): AsyncGenerator<GenEvent> {
  if (req.definitionId) {
    yield* generateDefinition(store, registry, req.definitionId, req.feedback);
    yield { type: 'done' };
    return;
  }

  const shotIds = req.shotId
    ? [req.shotId]
    : req.paragraphId
      ? paragraphShotIds(store.get(), req.paragraphId)
      : [];

  const opts: GenOpts = {
    feedback: req.feedback,
    variantMode: req.variantMode,
    resolution: req.resolution,
    duration: req.duration,
  };
  for (const shotId of shotIds) {
    yield* generateShot(store, registry, shotId, req.kind, opts);
  }
  yield { type: 'done' };
}
