/**
 * Document AST (ARCHITECTURE §4.1).
 *
 * Three-level hierarchy mirroring the paper:
 *   document = video, paragraph = sequence, sentence/marker = shot.
 *
 * These are plain, serializable data shapes — no methods, no behavior. Logic
 * (resolution, compilation, staleness) operates over them as pure functions in
 * later modules.
 */

import type { PipelineConfig } from '../config/types.js';
import type { CompiledPrompt } from '../compile/types.js';
import type { Definition, DefinitionRef, Sigil } from '../definitions/types.js';

/** Stable unique identifier for any node (document, block, inline, definition, variant). */
export type NodeId = string;

/**
 * Document-level metadata. Timestamps are ISO-8601 strings supplied by the
 * caller — the core stays clock-free so its logic is deterministic.
 */
export interface DocumentMeta {
  title?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * The root node — one video project.
 *
 * Definitions are stored as plain data here (so the document serializes
 * cleanly). The DefinitionRegistry index over them is derived at runtime in a
 * later phase, not stored on the node.
 */
export interface DocumentNode {
  id: NodeId;
  /** Document-level model assignments (the tier just above built-in defaults). */
  pipelineConfig: PipelineConfig;
  /** All @mention / #hashtag definitions, in document order. */
  definitions: Definition[];
  /** Headings and paragraphs, in order. */
  children: BlockNode[];
  meta: DocumentMeta;
}

/** A top-level block: a heading, a paragraph (== a sequence), or a definition line. */
export type BlockNode = HeadingNode | ParagraphNode | DefinitionBlock;

/** Heading depth, capped at 3 (decision recorded against ARCHITECTURE §12). */
export type HeadingLevel = 1 | 2 | 3;

/** A heading. May carry heading-scoped definitions and model config. */
export interface HeadingNode {
  type: 'heading';
  id: NodeId;
  level: HeadingLevel;
  text: string;
  /** Definitions scoped to this heading's content. */
  scopedDefs?: DefinitionRef[];
  /** Model assignments scoped to this heading's content (config tier between document and per-shot). */
  pipelineConfig?: PipelineConfig;
}

/** A paragraph == a sequence: an ordered run of inline content. */
export interface ParagraphNode {
  type: 'paragraph';
  id: NodeId;
  inlines: Inline[];
}

/**
 * A definition's position in the document's block flow. The definition's data
 * lives in {@link DocumentNode.definitions} (keyed by `definitionId`); this
 * block places it in the ordered stream so definitions can interleave with
 * shots and headings. Logic that builds the registry still reads
 * `doc.definitions`, so scoping/compilation/staleness are unaffected by where
 * the block sits.
 */
export interface DefinitionBlock {
  type: 'definition';
  id: NodeId;
  definitionId: NodeId;
}

/** Inline content within a paragraph. */
export type Inline = TextRun | RefInline | ShotInline | AudioInline;

/** Plain text. */
export interface TextRun {
  type: 'text';
  id: NodeId;
  text: string;
}

/**
 * An inline reference to a definition (`@name` / `#name`) as typed in the
 * document. Resolution from `name` to a concrete definition id happens later in
 * the resolve/ module, against the active scope.
 */
export interface RefInline {
  type: 'ref';
  id: NodeId;
  sigil: Sigil;
  name: string;
}

/** Lifecycle of a shot's generated output (matches the paper's status set). */
export type ShotStatus =
  | 'idle'
  | 'generating-image'
  | 'image-ready'
  | 'generating-video'
  | 'video-ready'
  | 'outdated'
  | 'error';

/** A shot == an atomic visual unit, rendered inline with a preview. */
export interface ShotInline {
  type: 'shot';
  id: NodeId;
  /** Raw user text following the marker, up to the next shot or paragraph break. */
  promptText: string;
  /** At least one variant; `activeVariant` indexes the live one. */
  variants: ShotVariant[];
  activeVariant: number;
  status: ShotStatus;
  /** Per-shot model override (highest-precedence config tier). */
  modelOverride?: PipelineConfig;
}

/** Kind of inline audio cue. */
export type AudioKind = 'speech' | 'music' | 'sfx';

/** Inline bracketed audio notation, e.g. `[dog barking]`, `[orchestral music]`. */
export interface AudioInline {
  type: 'audio';
  id: NodeId;
  audioKind: AudioKind;
  /** The bracketed description text. */
  description: string;
}

/** One generated alternative for a shot or a visual definition. */
export interface ShotVariant {
  id: NodeId;
  imageUrl?: string;
  videoUrl?: string;
  /** Provenance: the compiled prompt actually sent to the provider. */
  usedPrompt?: CompiledPrompt;
}
