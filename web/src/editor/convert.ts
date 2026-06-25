/**
 * Convert between the core DocumentNode and TipTap/ProseMirror JSON.
 *
 * The document is the source of truth: ProseMirror owns structure + prose + each
 * shot's promptText + each definition's editable fields; the store owns
 * variants/status + definition visuals. Shots and definitions are block nodes
 * (so they can interleave and reorder), so a core paragraph holding an inline
 * shot is split into prose paragraph(s) + shot block(s).
 *
 * Definitions live in `doc.definitions` (the registry data); a `DefinitionBlock`
 * in `children` records each one's position. This converter keeps the array and
 * the blocks in correspondence and falls back to rendering any block-less
 * definitions at the top (legacy/imported docs).
 */

import type {
  AudioKind,
  BlockNode,
  Definition,
  DefinitionScope,
  DocumentNode,
  HashtagKind,
  HeadingLevel,
  Inline,
  MentionKind,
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
const MENTION_KINDS: MentionKind[] = ['character', 'scene', 'ingredient', 'frame'];
const HASHTAG_KINDS: HashtagKind[] = ['style', 'camera', 'composition', 'ambience'];
const SCOPES: DefinitionScope[] = ['global', 'heading', 'local'];

function textNode(text: string): PMNode {
  return { type: 'text', text };
}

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

function scopeOf(value: unknown, fallback: DefinitionScope): DefinitionScope {
  return SCOPES.includes(value as DefinitionScope) ? (value as DefinitionScope) : fallback;
}

/** Build a valid Definition from a definition node's attrs + content. */
function nodeToDefinition(node: PMNode, prev: Definition | undefined): Definition {
  const definitionId = node.attrs?.definitionId ? String(node.attrs.definitionId) : `def-${Math.abs(hash(pmText(node)))}`;
  const name = String(node.attrs?.name ?? prev?.name ?? '');
  const description = pmText(node) || prev?.description || '';
  const scope = scopeOf(node.attrs?.scope, prev?.scope ?? 'global');
  // scopeHeadingId is bound from document position during the walk (not carried),
  // so a heading-scoped definition always tracks the section it sits in.
  const base = {
    id: definitionId,
    name,
    description,
    scope,
    ...(prev?.visual ? { visual: prev.visual } : {}),
  };
  if (node.attrs?.sigil === '#') {
    const kind = HASHTAG_KINDS.includes(node.attrs?.kind as HashtagKind) ? (node.attrs.kind as HashtagKind) : 'style';
    return { ...base, sigil: '#', kind };
  }
  const kind = MENTION_KINDS.includes(node.attrs?.kind as MentionKind) ? (node.attrs?.kind as MentionKind) : 'character';
  return { ...base, sigil: '@', kind };
}

// Tiny stable string hash for fallback ids (no Date/random).
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

// --- core → tiptap --------------------------------------------------------

function definitionToPM(def: Definition): PMNode {
  return {
    type: 'definition',
    attrs: { definitionId: def.id, sigil: def.sigil, kind: def.kind, name: def.name, scope: def.scope },
    content: def.description ? [textNode(def.description)] : [],
  };
}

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

export function coreToTiptap(doc: DocumentNode): PMDoc {
  const defById = new Map(doc.definitions.map((d) => [d.id, d]));
  const referenced = new Set<string>();
  for (const block of doc.children) {
    if (block.type === 'definition') referenced.add(block.definitionId);
  }

  const content: PMNode[] = [];

  // Fallback: definitions without a positional block render at the top.
  for (const def of doc.definitions) {
    if (!referenced.has(def.id)) content.push(definitionToPM(def));
  }

  for (const block of doc.children) {
    if (block.type === 'heading') {
      content.push({
        type: 'heading',
        attrs: { level: block.level },
        ...(block.text ? { content: [textNode(block.text)] } : {}),
      });
    } else if (block.type === 'definition') {
      const def = defById.get(block.definitionId);
      if (def) content.push(definitionToPM(def));
    } else {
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
  }

  if (content.length === 0) content.push({ type: 'paragraph' });
  return { type: 'doc', content };
}

// --- tiptap → core --------------------------------------------------------

export function tiptapToCore(pm: PMDoc, prev: DocumentNode): DocumentNode {
  const prevShots = new Map<string, ShotInline>();
  for (const block of prev.children) {
    if (block.type !== 'paragraph') continue;
    for (const inline of block.inlines) {
      if (inline.type === 'shot') prevShots.set(inline.id, inline);
    }
  }
  const prevDefs = new Map(prev.definitions.map((d) => [d.id, d]));

  let counter = 0;
  const id = (prefix: string) => `${prefix}-${counter++}`;

  const children: BlockNode[] = [];
  const definitions: Definition[] = [];

  // Track the active heading per level as we walk (markdown-style nesting), so a
  // heading-scoped definition binds to the deepest enclosing heading's section.
  const headingByLevel = new Map<number, string>();
  const deepestHeadingId = (): string | undefined => {
    let bestLevel = -1;
    let bestId: string | undefined;
    for (const [level, hid] of headingByLevel) {
      if (level > bestLevel) {
        bestLevel = level;
        bestId = hid;
      }
    }
    return bestId;
  };

  for (const node of pm.content ?? []) {
    if (node.type === 'heading') {
      const level = clampLevel(node.attrs?.level);
      const hid = id('h');
      children.push({ type: 'heading', id: hid, level, text: pmText(node) });
      headingByLevel.set(level, hid);
      for (const lvl of [...headingByLevel.keys()]) if (lvl > level) headingByLevel.delete(lvl);
    } else if (node.type === 'definition') {
      const def = nodeToDefinition(node, prevDefs.get(String(node.attrs?.definitionId ?? '')));
      if (def.scope === 'heading') {
        const bound = deepestHeadingId();
        if (bound) def.scopeHeadingId = bound;
      }
      definitions.push(def);
      children.push({ type: 'definition', id: def.id, definitionId: def.id });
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

  return { ...prev, definitions, children };
}
