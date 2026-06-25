/**
 * Reference resolution (ARCHITECTURE §4.3).
 *
 * Turns the `@name` / `#name` tokens in a shot's text into resolved
 * definitions, against the shot's heading scope. Pure functions.
 *
 * Shots store their description as raw `promptText`, so references are parsed
 * from that string. (The editor produces structured marks; this parser is the
 * headless equivalent the core operates on.)
 */

import { isHeading, isParagraph, isShot } from '../ast/guards.js';
import type { DocumentNode, NodeId, ParagraphNode, ShotInline } from '../ast/types.js';
import type { DefinitionRegistry } from '../definitions/registry.js';
import { headingContextAt, resolveDefinition } from '../definitions/scope.js';
import type { Definition, Sigil } from '../definitions/types.js';

/** A `@name` / `#name` token parsed out of raw text. */
export interface ParsedReference {
  sigil: Sigil;
  name: string;
  /** Character offset of the token's start in the source text. */
  start: number;
  /** The matched token, e.g. "@corgi". */
  raw: string;
}

/** A parsed reference paired with the definition it resolves to (if any). */
export interface ResolvedReference {
  ref: ParsedReference;
  /** The winning definition, or undefined for a dangling reference. */
  definition: Definition | undefined;
}

/** Where a shot lives in the document. */
export interface ShotLocation {
  shot: ShotInline;
  paragraph: ParagraphNode;
  /** Index of the containing paragraph in `doc.children`. */
  blockIndex: number;
}

// @name / #name — Unicode letters/digits, plus `_` and `-`.
const REFERENCE_RE = /([@#])([\p{L}\p{N}_-]+)/gu;

/** Extract every `@name` / `#name` token from raw text, in order. */
export function parseReferences(text: string): ParsedReference[] {
  const out: ParsedReference[] = [];
  for (const match of text.matchAll(REFERENCE_RE)) {
    const sigil = match[1];
    const name = match[2];
    if ((sigil !== '@' && sigil !== '#') || !name) continue;
    out.push({ sigil, name, start: match.index ?? 0, raw: match[0] ?? `${sigil}${name}` });
  }
  return out;
}

/** Resolve a batch of parsed references against a heading scope. */
export function resolveReferences(
  registry: DefinitionRegistry,
  refs: readonly ParsedReference[],
  headingContext: readonly NodeId[],
): ResolvedReference[] {
  return refs.map((ref) => ({
    ref,
    definition: resolveDefinition(registry, ref.sigil, ref.name, headingContext),
  }));
}

/** Find a shot and its containing paragraph by shot id. */
export function locateShot(doc: DocumentNode, shotId: NodeId): ShotLocation | undefined {
  for (let blockIndex = 0; blockIndex < doc.children.length; blockIndex++) {
    const block = doc.children[blockIndex];
    if (!block || !isParagraph(block)) continue;
    for (const inline of block.inlines) {
      if (isShot(inline) && inline.id === shotId) {
        return { shot: inline, paragraph: block, blockIndex };
      }
    }
  }
  return undefined;
}

/** Parse and resolve all references in a shot's text, in occurrence order. */
export function resolveShotReferences(
  doc: DocumentNode,
  registry: DefinitionRegistry,
  shotId: NodeId,
): ResolvedReference[] {
  const location = locateShot(doc, shotId);
  if (!location) return [];
  const headingContext = headingContextAt(doc, location.blockIndex);
  return resolveReferences(registry, parseReferences(location.shot.promptText), headingContext);
}

/** The distinct definitions a shot references, in first-occurrence order (dangling refs dropped). */
export function referencedDefinitions(
  doc: DocumentNode,
  registry: DefinitionRegistry,
  shotId: NodeId,
): Definition[] {
  const seen = new Set<NodeId>();
  const out: Definition[] = [];
  for (const { definition } of resolveShotReferences(doc, registry, shotId)) {
    if (definition && !seen.has(definition.id)) {
      seen.add(definition.id);
      out.push(definition);
    }
  }
  return out;
}

/**
 * Definitions referenced in the text of the active ancestor headings — they
 * apply to every shot in that section. This is how a top-defined definition is
 * "used at heading level": tag a heading (e.g. `## Act 2 #noir`) and it covers
 * the whole section; reference the same definition in several headings to reuse
 * it. Returned in heading order (shallow → deep), dangling refs dropped.
 */
export function headingReferencedDefinitions(
  doc: DocumentNode,
  registry: DefinitionRegistry,
  headingContext: readonly NodeId[],
): Definition[] {
  const seen = new Set<NodeId>();
  const out: Definition[] = [];
  for (const headingId of headingContext) {
    const block = doc.children.find((b) => b.id === headingId);
    if (!block || !isHeading(block)) continue;
    for (const { definition } of resolveReferences(registry, parseReferences(block.text), headingContext)) {
      if (definition && !seen.has(definition.id)) {
        seen.add(definition.id);
        out.push(definition);
      }
    }
  }
  return out;
}
