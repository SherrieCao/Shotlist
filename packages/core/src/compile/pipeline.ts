/**
 * Compilation pipeline (ARCHITECTURE §4.3): orchestrates the stages
 * user → structured → rewritten and gathers reference images, producing a
 * {@link CompiledPrompt}.
 *
 * The rewrite stage is optional: omit `rewrite` to get the structured prompt
 * alone (the keyless / preview path). When provided, the core calls the
 * injected text model — it never imports a provider itself.
 */

import type { DocumentNode, NodeId } from '../ast/types.js';
import { DefinitionRegistry } from '../definitions/registry.js';
import { locateShot } from '../resolve/references.js';
import { selectLabeledImageRefs } from '../resolve/imageRefs.js';
import type { CompiledPrompt } from './types.js';
import { buildStructuredPrompt } from './structured.js';
import { rewritePrompt, type RewriteTarget, type TextCompletionFn } from './rewrite.js';

export interface CompileOptions {
  /** Injected text model for the rewrite stage. Omit to skip rewriting. */
  rewrite?: TextCompletionFn;
  /** Which rewriter to use when rewriting (default 'image'). */
  target?: RewriteTarget;
  /** Override the reference-image cap. */
  maxReferenceImages?: number;
  /** Extra reference image URLs inferred by an injected LLM step. */
  implicitRefs?: readonly string[];
  /** User feedback to steer a regeneration; folded into the prompt. */
  feedback?: string;
}

/** Compile a shot into its prompt + reference images. */
export async function compileShot(
  doc: DocumentNode,
  shotId: NodeId,
  options: CompileOptions = {},
): Promise<CompiledPrompt> {
  const location = locateShot(doc, shotId);
  if (!location) throw new Error(`shot not found: ${shotId}`);

  const registry = new DefinitionRegistry(doc.definitions);
  const labeled = selectLabeledImageRefs(doc, registry, shotId, {
    maxReferenceImages: options.maxReferenceImages,
    implicitRefs: options.implicitRefs,
  });
  const imageRefs = labeled.map((r) => r.url);

  let structured = buildStructuredPrompt(doc, registry, shotId);
  if (labeled.length > 0) {
    structured += `\nREFERENCES (images provided to the model, in order):\n${labeled
      .map((r, i) => `${i + 1}. ${r.label}`)
      .join('\n')}`;
  }
  if (options.feedback) structured = `${structured}\nFEEDBACK: ${options.feedback}`;

  const result: CompiledPrompt = {
    user: location.shot.promptText,
    structured,
    imageRefs,
  };

  if (options.rewrite) {
    result.rewritten = await rewritePrompt(options.target ?? 'image', { structured }, options.rewrite);
  }

  return result;
}
