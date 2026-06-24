import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { ShotNodeView } from '../../components/ShotNodeView';

/**
 * A shot — a block node whose inline content is the shot's promptText. The
 * React NodeView renders the thumbnail + status + generate controls around the
 * editable content. The shot's id is the stable handle into the store's
 * variants/status; promptText lives as the node's content.
 */
export const Shot = Node.create({
  name: 'shot',
  group: 'block',
  content: 'inline*',
  defining: true,
  isolating: true,
  draggable: true,

  addAttributes() {
    return {
      shotId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-shot-id'),
        renderHTML: (attrs) => ({ 'data-shot-id': attrs.shotId as string }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-shot-id]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { class: 'shot-block' }), 0];
  },

  // Enter inserts a line break inside the shot's text (rather than splitting it).
  addKeyboardShortcuts() {
    return {
      Enter: () => (this.editor.isActive('shot') ? this.editor.commands.setHardBreak() : false),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ShotNodeView);
  },
});
