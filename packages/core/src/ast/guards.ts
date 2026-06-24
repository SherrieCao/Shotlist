/**
 * Type guards for narrowing AST unions (ARCHITECTURE §4.1).
 *
 * Each guard discriminates on the literal `type` field, so callers can iterate
 * `BlockNode` / `Inline` collections and narrow without manual `type` checks.
 */

import type {
  AudioInline,
  BlockNode,
  DefinitionBlock,
  HeadingNode,
  Inline,
  ParagraphNode,
  RefInline,
  ShotInline,
  TextRun,
} from './types.js';

/** Narrows a block to a heading. */
export function isHeading(node: BlockNode): node is HeadingNode {
  return node.type === 'heading';
}

/** Narrows a block to a paragraph (== a sequence). */
export function isParagraph(node: BlockNode): node is ParagraphNode {
  return node.type === 'paragraph';
}

/** Narrows a block to a definition line. */
export function isDefinitionBlock(node: BlockNode): node is DefinitionBlock {
  return node.type === 'definition';
}

/** Narrows an inline to plain text. */
export function isTextRun(inline: Inline): inline is TextRun {
  return inline.type === 'text';
}

/** Narrows an inline to a definition reference (`@`/`#`). */
export function isRefInline(inline: Inline): inline is RefInline {
  return inline.type === 'ref';
}

/** Narrows an inline to a shot. */
export function isShot(inline: Inline): inline is ShotInline {
  return inline.type === 'shot';
}

/** Narrows an inline to a bracketed audio cue. */
export function isAudio(inline: Inline): inline is AudioInline {
  return inline.type === 'audio';
}
