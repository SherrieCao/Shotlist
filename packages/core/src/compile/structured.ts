/**
 * Stage 1 of compilation: structured prompt (ARCHITECTURE §4.3 / paper §4.4.1).
 *
 * Builds the `DESCRIPTION` + `DEFINITIONS` block for a shot by resolving its
 * references and gathering the ambient (global + heading-scoped) definitions
 * that apply at its location. Pure.
 *
 *   DESCRIPTION: @Hedgehog driving his @bus #3D
 *   DEFINITIONS:
 *   Character @Hedgehog = a cute hedgehog in a white shirt
 *   Ingredient @bus = London red bus
 *   Style #3D = 3D animation style
 */

import type { DocumentNode, NodeId } from '../ast/types.js';
import type { DefinitionRegistry } from '../definitions/registry.js';
import { activeDefinitions, headingContextAt } from '../definitions/scope.js';
import type { Definition, DefinitionKind } from '../definitions/types.js';
import { headingReferencedDefinitions, locateShot, referencedDefinitions } from '../resolve/references.js';

/** Human label for a definition kind, e.g. 'character' → 'Character'. */
function kindLabel(kind: DefinitionKind): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

/** One `Kind @name = description` line. */
function definitionLine(def: Definition): string {
  return `${kindLabel(def.kind)} ${def.sigil}${def.name} = ${def.description}`;
}

/**
 * The definitions that affect a shot, deduped, in priority order: the shot's
 * explicitly-referenced definitions first, then definitions referenced by the
 * shot's ancestor headings (section-level), then the global "all" qualities.
 * Local definitions only appear when referenced — in a shot or a heading.
 *
 * Shared by the structured-prompt builder and the staleness fingerprint so both
 * agree on exactly what a shot depends on.
 */
export function effectiveDefinitions(
  doc: DocumentNode,
  registry: DefinitionRegistry,
  shotId: NodeId,
): Definition[] {
  const location = locateShot(doc, shotId);
  if (!location) return [];

  const headingContext = headingContextAt(doc, location.blockIndex);
  const referenced = referencedDefinitions(doc, registry, shotId);
  const headingReferenced = headingReferencedDefinitions(doc, registry, headingContext);
  const ambient = activeDefinitions(registry, headingContext).filter((d) => d.scope === 'global');

  const seen = new Set<NodeId>();
  const defs: Definition[] = [];
  for (const def of [...referenced, ...headingReferenced, ...ambient]) {
    if (!seen.has(def.id)) {
      seen.add(def.id);
      defs.push(def);
    }
  }
  return defs;
}

/**
 * Structured prompt for a visual definition's own preview: its description plus
 * the document-wide (global) #hashtag qualities. Global qualities (style,
 * ambience, camera, composition) apply to everything — including a
 * character/scene preview — so previews stay consistent with the rest of the
 * document. Global @mentions are not folded in (a single asset's preview should
 * show only that asset).
 */
export function buildDefinitionPrompt(registry: DefinitionRegistry, definitionId: NodeId): string {
  const def = registry.get(definitionId);
  if (!def) throw new Error(`definition not found: ${definitionId}`);

  const lines = [`DESCRIPTION: ${def.description || def.name}`];
  const qualities = registry.globals().filter((d) => d.sigil === '#' && d.id !== definitionId);
  if (qualities.length > 0) {
    lines.push('DEFINITIONS:');
    for (const q of qualities) lines.push(definitionLine(q));
  }
  return lines.join('\n');
}

/**
 * Build the structured prompt for a shot — a DESCRIPTION line plus one line per
 * effective definition.
 */
export function buildStructuredPrompt(
  doc: DocumentNode,
  registry: DefinitionRegistry,
  shotId: NodeId,
): string {
  const location = locateShot(doc, shotId);
  if (!location) throw new Error(`shot not found: ${shotId}`);

  const defs = effectiveDefinitions(doc, registry, shotId);

  const lines = [`DESCRIPTION: ${location.shot.promptText}`];
  if (defs.length > 0) {
    lines.push('DEFINITIONS:');
    for (const def of defs) lines.push(definitionLine(def));
  }
  return lines.join('\n');
}
