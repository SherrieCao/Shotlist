import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

/**
 * View-only @mention / #hashtag pills (shotlist-design). A decoration plugin
 * scans text for @name / #name tokens and styles them — it never touches the
 * document model, so promptText stays literal text and the core's reference
 * parser keeps working. No marks, no nodes, no input rules.
 */
const REF_RE = /[@#][\p{L}\p{N}_-]+/gu;

function build(doc: PMNode): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    for (const match of node.text.matchAll(REF_RE)) {
      const start = pos + (match.index ?? 0);
      const end = start + match[0].length;
      const cls = match[0].startsWith('@') ? 'ref mention' : 'ref hashtag';
      decorations.push(Decoration.inline(start, end, { class: cls }));
    }
  });
  return DecorationSet.create(doc, decorations);
}

export const ReferenceHighlight = Extension.create({
  name: 'referenceHighlight',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        state: {
          init: (_config, { doc }) => build(doc),
          apply: (tr, old) => (tr.docChanged ? build(tr.doc) : old),
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
