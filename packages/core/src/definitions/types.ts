/**
 * Definition system types (ARCHITECTURE §4.2): @mentions (noun-like assets) and
 * #hashtags (adjective-like qualities), each with a scope.
 *
 * Modeled as a discriminated union on `sigil` so illegal pairings (e.g. a
 * `@composition` or `#character`) are unrepresentable. The DefinitionRegistry
 * index and scoping/resolution logic are built in later phases.
 */

import type { NodeId, ShotVariant } from '../ast/types.js';

/** Sigil that introduces a reference: `@` for mentions, `#` for hashtags. */
export type Sigil = '@' | '#';

/** @mention kinds — noun-like assets. */
export type MentionKind = 'character' | 'scene' | 'ingredient' | 'frame';

/** #hashtag kinds — adjective-like qualities. */
export type HashtagKind = 'style' | 'camera' | 'composition' | 'ambience';

/** All definition kinds. */
export type DefinitionKind = MentionKind | HashtagKind;

/**
 * Where a definition applies:
 * - `global`  — across the whole document (the reserved name "all")
 * - `heading` — within the heading it is bound to (`scopeHeadingId`)
 * - `local`   — only where explicitly referenced
 */
export type DefinitionScope = 'global' | 'heading' | 'local';

/** Fields shared by every definition, regardless of sigil. */
interface DefinitionBase {
  id: NodeId;
  /** Reference name, e.g. "corgi", "all", "filmnoir". */
  name: string;
  description: string;
  /** Optional visual definition (reference image variants) for stronger consistency. */
  visual?: ShotVariant[];
  scope: DefinitionScope;
  /** Set when `scope === 'heading'`: the heading this definition is bound to. */
  scopeHeadingId?: NodeId;
}

/** A `@mention` definition — a reusable noun-like asset. */
export interface MentionDefinition extends DefinitionBase {
  sigil: '@';
  kind: MentionKind;
}

/** A `#hashtag` definition — a reusable adjective-like quality. */
export interface HashtagDefinition extends DefinitionBase {
  sigil: '#';
  kind: HashtagKind;
}

/** A parametrized, reusable asset or quality referenced by `@name` / `#name`. */
export type Definition = MentionDefinition | HashtagDefinition;

/** A lightweight reference to a {@link Definition} by id (heading scoping, resolution). */
export type DefinitionRef = NodeId;
