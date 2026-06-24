/**
 * Stage 2 of compilation: prompt rewriting (ARCHITECTURE §4.3 / paper §9.4).
 *
 * The structured prompt is polished into fluent, model-optimized language by a
 * text model. The core stays network-free: it defines the seam
 * ({@link TextCompletionFn}) and the system prompts; the server injects a real
 * implementation, tests inject a fake.
 *
 * The system prompts below are our own (clean-room) — written to the paper's
 * documented goals (§9.4), not copied (the paper does not publish its prompts).
 */

/** Input to a text completion: a system instruction and a user prompt. */
export interface TextCompletionInput {
  system: string;
  prompt: string;
}

/** The injected text-completion seam (server supplies a provider; tests a fake). */
export type TextCompletionFn = (input: TextCompletionInput) => Promise<string>;

/** Which rewriter to apply. */
export type RewriteTarget = 'image' | 'video';

/** System prompt for the image rewriter. */
export const IMAGE_REWRITER_SYSTEM = `You are a prompt engineer for a text-to-image model. Rewrite the structured prompt into a single, vivid, natural-language description of ONE image.

Rules:
- Use only what DESCRIPTION and DEFINITIONS provide. Stay faithful to every referenced definition's appearance, setting, and style.
- Resolve each @reference and #reference into concrete visual detail. Do not leave @ or # tokens in the output.
- If a REFERENCES list is given, those numbered images are supplied to the model as visual references in that order — write the scene so each is used (e.g. the character from reference 1, in the setting from reference 2).
- Be visually specific and free of contradictions. Treat #camera and #composition as framing cues.
- If a subject's setting is unspecified, place it on a plain, uncluttered background.
- Output ONLY the description — no preamble, no list, no quotes.`;

/** System prompt for the video rewriter. */
export const VIDEO_REWRITER_SYSTEM = `You are a prompt engineer for a text-to-video model. Expand the structured prompt into a single, coherent shot description with motion and temporal flow.

Rules:
- Stay faithful to every referenced definition. Resolve @ and # tokens into concrete detail; do not leave tokens in the output.
- If a REFERENCES list is given, those numbered images are supplied as visual references in that order — write the shot so each is used (e.g. the character from reference 1 in the setting from reference 2).
- Describe, in order: the opening framing, the main action/motion during the clip, and the ending frame (for continuity with the next shot).
- Apply cinematography for #camera and #composition cues (pan, dolly, push-in, etc.).
- Include audio ONLY when given as an explicit [bracketed] cue. Otherwise instruct the model to avoid background music, speech, and on-screen text.
- Output ONLY the shot description — no preamble, no list, no quotes.`;

/** Input to a rewrite: the structured prompt plus optional extra context. */
export interface RewriteInput {
  structured: string;
  /** Extra context (e.g. audio cues, preceding-shot summary). Appended under CONTEXT:. */
  context?: string;
}

/** Rewrite a structured prompt for image or video generation via the injected text model. */
export async function rewritePrompt(
  target: RewriteTarget,
  input: RewriteInput,
  complete: TextCompletionFn,
): Promise<string> {
  const system = target === 'video' ? VIDEO_REWRITER_SYSTEM : IMAGE_REWRITER_SYSTEM;
  const prompt = input.context
    ? `${input.structured}\n\nCONTEXT:\n${input.context}`
    : input.structured;
  const out = await complete({ system, prompt });
  return out.trim();
}
