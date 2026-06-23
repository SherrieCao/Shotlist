/**
 * Reference-image selection (ARCHITECTURE §4.3).
 *
 * Chooses which preview images feed a shot's image generation, in priority
 * order, capped to the model's limit:
 *   1. the referenced definitions' own preview images,
 *   2. the preceding shot's image in the same paragraph (sequence continuity),
 *   3. optional LLM-inferred implicit references (injected — the core stays
 *      network-free and only defines the seam).
 *
 * Pure function over the document + registry.
 */

import { isShot } from '../ast/guards.js';
import type { DocumentNode, NodeId, ParagraphNode, ShotInline, ShotVariant } from '../ast/types.js';
import { DEFAULT_MAX_REFERENCE_IMAGES } from '../config/types.js';
import type { DefinitionRegistry } from '../definitions/registry.js';
import type { Definition } from '../definitions/types.js';
import { locateShot, referencedDefinitions } from './references.js';

export interface ImageRefOptions {
  /** Cap on the number of reference images (default {@link DEFAULT_MAX_REFERENCE_IMAGES} = 4). */
  maxReferenceImages?: number;
  /**
   * Image URLs inferred by an injected LLM step (e.g. a location reintroduced
   * later). Appended after the deterministic references, before the cap.
   */
  implicitRefs?: readonly string[];
}

/** First variant image url, if any. */
function firstImageUrl(variants: readonly ShotVariant[] | undefined): string | undefined {
  return variants?.find((v) => v.imageUrl !== undefined)?.imageUrl;
}

/** A shot's current preview image: its active variant, else the first variant with an image. */
function shotImageUrl(shot: ShotInline): string | undefined {
  return shot.variants[shot.activeVariant]?.imageUrl ?? firstImageUrl(shot.variants);
}

/** A definition's reference image (from its optional visual definition). */
function definitionImageUrl(def: Definition): string | undefined {
  return firstImageUrl(def.visual);
}

/** The image of the most recent shot before `shotId` within the same paragraph. */
function precedingShotImage(paragraph: ParagraphNode, shotId: NodeId): string | undefined {
  let lastImage: string | undefined;
  for (const inline of paragraph.inlines) {
    if (isShot(inline) && inline.id === shotId) break;
    if (isShot(inline)) {
      const url = shotImageUrl(inline);
      if (url) lastImage = url;
    }
  }
  return lastImage;
}

/** Select the reference image URLs for a shot, in priority order, deduped and capped. */
export function selectImageRefs(
  doc: DocumentNode,
  registry: DefinitionRegistry,
  shotId: NodeId,
  options: ImageRefOptions = {},
): string[] {
  const location = locateShot(doc, shotId);
  if (!location) return [];

  const max = options.maxReferenceImages ?? DEFAULT_MAX_REFERENCE_IMAGES;
  const urls: string[] = [];

  for (const def of referencedDefinitions(doc, registry, shotId)) {
    const url = definitionImageUrl(def);
    if (url) urls.push(url);
  }

  const preceding = precedingShotImage(location.paragraph, shotId);
  if (preceding) urls.push(preceding);

  if (options.implicitRefs) urls.push(...options.implicitRefs);

  return [...new Set(urls)].slice(0, max);
}
