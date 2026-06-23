/**
 * Definition registry (ARCHITECTURE §4.2).
 *
 * A derived, runtime lookup index over a document's flat `Definition[]`. The
 * document stores definitions as plain serializable data; this index is built
 * over them on demand for fast `by-id` and `by-name` lookup. It holds no state
 * the document doesn't already own.
 */

import type { NodeId } from '../ast/types.js';
import type { Definition, Sigil } from './types.js';

/** Normalize a reference name for matching: trimmed and case-insensitive. */
function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

/** Composite lookup key for a definition: sigil + normalized name. */
function nameKey(sigil: Sigil, name: string): string {
  return `${sigil}${normalizeName(name)}`;
}

/**
 * Indexes a set of definitions for lookup by id and by (sigil, name).
 *
 * Multiple definitions may share a (sigil, name) at different scopes — name
 * lookup therefore returns all candidates, in document order; choosing the
 * winning one for a location is the job of {@link resolveDefinition} in scope.ts.
 */
export class DefinitionRegistry {
  private readonly byId = new Map<NodeId, Definition>();
  private readonly byNameKey = new Map<string, Definition[]>();

  constructor(definitions: readonly Definition[]) {
    for (const def of definitions) {
      this.byId.set(def.id, def);
      const key = nameKey(def.sigil, def.name);
      const bucket = this.byNameKey.get(key);
      if (bucket) bucket.push(def);
      else this.byNameKey.set(key, [def]);
    }
  }

  /** Look up a definition by its id. */
  get(id: NodeId): Definition | undefined {
    return this.byId.get(id);
  }

  /** All definitions matching a sigil + name (case-insensitive), in document order. */
  byName(sigil: Sigil, name: string): Definition[] {
    return this.byNameKey.get(nameKey(sigil, name)) ?? [];
  }

  /** Every definition, in document order. */
  all(): Definition[] {
    return [...this.byId.values()];
  }

  /** Global definitions (the document-wide "all" qualities). */
  globals(): Definition[] {
    return this.all().filter((d) => d.scope === 'global');
  }
}
