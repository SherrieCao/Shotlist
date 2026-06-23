/**
 * Definition scoping & resolution (ARCHITECTURE §4.2).
 *
 * Three scopes, in increasing specificity: global < heading < local. When the
 * same name is defined at multiple scopes, the most specific one active at a
 * location wins — the same precedence shape as model config (§6), on purpose.
 *
 * Pure functions over the document + registry. No traversal state is stored.
 */

import { isHeading } from '../ast/guards.js';
import type { DocumentNode, NodeId } from '../ast/types.js';
import type { DefinitionRegistry } from './registry.js';
import type { Definition, DefinitionScope, Sigil } from './types.js';

/** Specificity ranking — higher wins. Mirrors `local > heading > global`. */
const SCOPE_RANK: Record<DefinitionScope, number> = {
  local: 3,
  heading: 2,
  global: 1,
};

/**
 * The active heading ancestry (heading ids) for the block at `blockIndex`.
 *
 * Walks the blocks before `blockIndex`, maintaining one active heading per
 * level: a heading of level L replaces the active heading at L and clears any
 * deeper levels (markdown-style nesting). Returns the surviving ancestry,
 * ordered shallow → deep.
 */
export function headingContextAt(doc: DocumentNode, blockIndex: number): NodeId[] {
  const activeByLevel = new Map<number, NodeId>();
  const limit = Math.min(blockIndex, doc.children.length);

  for (let i = 0; i < limit; i++) {
    const block = doc.children[i]!;
    if (!isHeading(block)) continue;
    activeByLevel.set(block.level, block.id);
    for (const level of [...activeByLevel.keys()]) {
      if (level > block.level) activeByLevel.delete(level);
    }
  }

  return [...activeByLevel.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, id]) => id);
}

/** Convenience: heading ancestry for a block identified by id (empty if not found). */
export function headingContextForBlock(doc: DocumentNode, blockId: NodeId): NodeId[] {
  const index = doc.children.findIndex((b) => b.id === blockId);
  return index < 0 ? [] : headingContextAt(doc, index);
}

/** Whether a definition is active given an active heading ancestry. */
export function isDefinitionInScope(
  def: Definition,
  headingContext: readonly NodeId[],
): boolean {
  switch (def.scope) {
    case 'global':
      return true;
    case 'local':
      return true; // available document-wide; precedence distinguishes it
    case 'heading':
      return def.scopeHeadingId !== undefined && headingContext.includes(def.scopeHeadingId);
  }
}

/**
 * Resolve a `@name` / `#name` reference to the winning definition at a location.
 *
 * Among definitions matching (sigil, name) that are in scope, the most specific
 * scope wins (local > heading > global). Ties within a scope keep the
 * earliest-defined one. Returns undefined if nothing matches in scope.
 */
export function resolveDefinition(
  registry: DefinitionRegistry,
  sigil: Sigil,
  name: string,
  headingContext: readonly NodeId[],
): Definition | undefined {
  const candidates = registry
    .byName(sigil, name)
    .filter((d) => isDefinitionInScope(d, headingContext));

  if (candidates.length === 0) return undefined;

  return candidates.reduce((best, d) =>
    SCOPE_RANK[d.scope] > SCOPE_RANK[best.scope] ? d : best,
  );
}

/**
 * Every definition active at a location — referenced or ambient. The compiler
 * uses this to gather the definitions block for a shot (global "all" qualities,
 * in-scope heading definitions, and document-wide locals).
 */
export function activeDefinitions(
  registry: DefinitionRegistry,
  headingContext: readonly NodeId[],
): Definition[] {
  return registry.all().filter((d) => isDefinitionInScope(d, headingContext));
}
