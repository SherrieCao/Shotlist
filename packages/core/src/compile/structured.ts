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
import { locateShot, referencedDefinitions } from '../resolve/references.js';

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
 * explicitly-referenced definitions first, then the ambient ones in scope
 * (global "all" qualities and heading-scoped definitions). Local definitions
 * only appear when referenced.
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
  const ambient = activeDefinitions(registry, headingContext).filter(
    (d) => d.scope === 'global' || d.scope === 'heading',
  );

  const seen = new Set<NodeId>();
  const defs: Definition[] = [];
  for (const def of [...referenced, ...ambient]) {
    if (!seen.has(def.id)) {
      seen.add(def.id);
      defs.push(def);
    }
  }
  return defs;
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
