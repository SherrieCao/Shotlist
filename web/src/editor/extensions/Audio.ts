import { Node, mergeAttributes } from '@tiptap/core';

/** An inline bracketed audio cue, rendered as a `♪ …` chip. */
export const Audio = Node.create({
  name: 'audio',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      audioKind: { default: 'sfx' },
      description: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-audio]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, { 'data-audio': '', class: 'audio-chip' }),
      `♪ ${String(node.attrs.description ?? '')}`,
    ];
  },
});
