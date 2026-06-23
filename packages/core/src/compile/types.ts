/**
 * Prompt-compilation output types (ARCHITECTURE §4.3).
 *
 * The compiler itself (user → structured → rewritten) is built in a later
 * phase; this file declares the shape it produces, which the AST references as
 * a shot's provenance (what was actually sent to the provider).
 */

/**
 * The product of compiling a shot's text against the definition set.
 */
export interface CompiledPrompt {
  /** Raw user text following the shot marker. */
  user: string;
  /** Structured prompt: a DESCRIPTION line plus the resolved DEFINITIONS block. */
  structured: string;
  /** LLM-polished prompt, produced via an injected TextProvider. Absent until rewritten. */
  rewritten?: string;
  /**
   * Chosen reference image URLs, in priority order, capped to the image model's
   * limit (e.g. Flux Kontext: 4).
   */
  imageRefs: string[];
}
