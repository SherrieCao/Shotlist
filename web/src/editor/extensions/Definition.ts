import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { DefinitionNodeView } from '../../components/DefinitionNodeView';

/**
 * A definition — a built-in document line: `[type pill] @name = [preview] desc`.
 * A block node whose inline content is the description (so it supports @/#
 * pills and nested-definition references). The name/sigil/kind/scope live in
 * attrs; the visual preview comes from the store by definitionId. Draggable, so
 * it interleaves with shots via the global drag handle.
 */
export const Definition = Node.create({
  name: 'definition',
  group: 'block',
  content: 'inline*',
  defining: true,
  isolating: true,
  draggable: true,

  addAttributes() {
    return {
      definitionId: { default: null },
      sigil: { default: '@' },
      kind: { default: 'character' },
      name: { default: 'name' },
      scope: { default: 'global' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-definition-id]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-definition-id': HTMLAttributes.definitionId, class: 'def-line' }), 0];
  },

  // Enter inserts a line break inside the description (rather than splitting it).
  addKeyboardShortcuts() {
    return {
      Enter: () => (this.editor.isActive('definition') ? this.editor.commands.setHardBreak() : false),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(DefinitionNodeView);
  },
});
