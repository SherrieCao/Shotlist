/**
 * Convert between the core DocumentNode and TipTap/ProseMirror JSON.
 *
 * The document is the source of truth: ProseMirror owns structure + prose + each
 * shot's promptText; the store owns variants/status. Shots are rendered as
 * block nodes (thumbnail + the sentence beside it), so a core paragraph that
 * holds an inline shot is split into prose paragraph(s) + shot block(s).
 * Definitions are NOT in the editor doc (rendered as chips); they are carried
 * through unchanged from the previous document.
 */

import type {
  AudioKind,
  BlockNode,
  DocumentNode,
  HeadingLevel,
  Inline,
  ShotInline,
} from '@shotlist/core';

export interface PMNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PMNode[];
  text?: string;
}

export interface PMDoc {
  type: 'doc';
  content: PMNode[];
}

const AUDIO_KINDS: AudioKind[] = ['speech', 'music', 'sfx'];

function textNode(text: string): PMNode {
  return { type: 'text', text };
}

/** All text contained in a node (recursively), ignoring atom nodes like audio. */
function pmText(node: PMNode): string {
  if (node.text !== undefined) return node.text;
  return (node.content ?? []).map(pmText).join('');
}

function clampLevel(level: unknown): HeadingLevel {
  return level === 1 || level === 3 ? level : 2;
}

function audioKindOf(value: unknown): AudioKind {
  return AUDIO_KINDS.includes(value as AudioKind) ? (value as AudioKind) : 'sfx';
}

// --- core → tiptap --------------------------------------------------------

function inlineToPM(inline: Exclude<Inline, ShotInline>): PMNode | null {
  switch (inline.type) {
    case 'text':
      return inline.text ? textNode(inline.text) : null;
    case 'ref':
      return textNode(`${inline.sigil}${inline.name}`);
    case 'audio':
      return { type: 'audio', attrs: { audioKind: inline.audioKind, description: inline.description } };
  }
}

function shotToPM(shot: ShotInline): PMNode {
  return {
    type: 'shot',
    attrs: { shotId: shot.id },
    content: shot.promptText ? [textNode(shot.promptText)] : [],
  };
}

/** Convert a core document to ProseMirror JSON for the editor. */
export function coreToTiptap(doc: DocumentNode): PMDoc {
  const content: PMNode[] = [];

  for (const block of doc.children) {
    if (block.type === 'heading') {
      content.push({
        type: 'heading',
        attrs: { level: block.level },
        ...(block.text ? { content: [textNode(block.text)] } : {}),
      });
      continue;
    }

    let run: PMNode[] = [];
    const flush = () => {
      if (run.length) content.push({ type: 'paragraph', content: run });
      run = [];
    };

    for (const inline of block.inlines) {
      if (inline.type === 'shot') {
        flush();
        content.push(shotToPM(inline));
      } else {
        const pm = inlineToPM(inline);
        if (pm) run.push(pm);
      }
    }
    flush();
  }

  if (content.length === 0) content.push({ type: 'paragraph' });
  return { type: 'doc', content };
}

// --- tiptap → core --------------------------------------------------------

/** Convert ProseMirror JSON back to a core document, merging shot data from `prev`. */
export function tiptapToCore(pm: PMDoc, prev: DocumentNode): DocumentNode {
  const prevShots = new Map<string, ShotInline>();
  for (const block of prev.children) {
    if (block.type !== 'paragraph') continue;
    for (const inline of block.inlines) {
      if (inline.type === 'shot') prevShots.set(inline.id, inline);
    }
  }

  let counter = 0;
  const id = (prefix: string) => `${prefix}-${counter++}`;
  const children: BlockNode[] = [];

  for (const node of pm.content ?? []) {
    if (node.type === 'heading') {
      children.push({ type: 'heading', id: id('h'), level: clampLevel(node.attrs?.level), text: pmText(node) });
    } else if (node.type === 'shot') {
      const shotId = node.attrs?.shotId ? String(node.attrs.shotId) : id('shot');
      const prevShot = prevShots.get(shotId);
      const shot: ShotInline = {
        type: 'shot',
        id: shotId,
        promptText: pmText(node),
        variants: prevShot?.variants ?? [{ id: `${shotId}-v0` }],
        activeVariant: prevShot?.activeVariant ?? 0,
        status: prevShot?.status ?? 'idle',
        ...(prevShot?.modelOverride ? { modelOverride: prevShot.modelOverride } : {}),
      };
      children.push({ type: 'paragraph', id: id('p'), inlines: [shot] });
    } else {
      const inlines: Inline[] = [];
      for (const child of node.content ?? []) {
        if (child.type === 'text' && child.text) {
          inlines.push({ type: 'text', id: id('t'), text: child.text });
        } else if (child.type === 'audio') {
          inlines.push({
            type: 'audio',
            id: id('a'),
            audioKind: audioKindOf(child.attrs?.audioKind),
            description: String(child.attrs?.description ?? ''),
          });
        }
      }
      children.push({ type: 'paragraph', id: id('p'), inlines });
    }
  }

  return { ...prev, children };
}
