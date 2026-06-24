import type { Editor, Range } from '@tiptap/core';
import type { HashtagKind, MentionKind, AudioKind } from '@shotlist/core';

export interface SlashItem {
  group: string;
  title: string;
  run: (editor: Editor, range: Range) => void;
}

function id(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Insert a definition line (built into the document flow) at the cursor. */
function definitionItem(group: string, title: string, sigil: '@' | '#', kind: string): SlashItem {
  return {
    group,
    title,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .insertContentAt(range, {
          type: 'definition',
          attrs: { definitionId: id('def'), sigil, kind, name: kind, scope: 'global' },
          content: [{ type: 'text', text: 'description…' }],
        })
        .run(),
  };
}

function mentionItem(title: string, kind: MentionKind): SlashItem {
  return definitionItem('Mention  @', title, '@', kind);
}

function hashtagItem(title: string, kind: HashtagKind): SlashItem {
  return definitionItem('Hashtag  #', title, '#', kind);
}

function audioItem(title: string, audioKind: AudioKind): SlashItem {
  return {
    group: 'Audio',
    title,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .insertContentAt(range, { type: 'audio', attrs: { audioKind, description: title.toLowerCase() } })
        .run(),
  };
}

export const SLASH_ITEMS: SlashItem[] = [
  {
    group: 'Blocks',
    title: 'New Shot',
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .insertContentAt(range, {
          type: 'shot',
          attrs: { shotId: id('shot') },
          content: [{ type: 'text', text: 'describe the shot…' }],
        })
        .run(),
  },
  mentionItem('Character', 'character'),
  mentionItem('Scene', 'scene'),
  mentionItem('Ingredient', 'ingredient'),
  mentionItem('Frame', 'frame'),
  hashtagItem('Style', 'style'),
  hashtagItem('Camera', 'camera'),
  hashtagItem('Composition', 'composition'),
  hashtagItem('Ambience', 'ambience'),
  audioItem('VoiceOver', 'speech'),
  audioItem('Music', 'music'),
  audioItem('SFX', 'sfx'),
];

export function filterSlashItems(query: string): SlashItem[] {
  const q = query.toLowerCase();
  return SLASH_ITEMS.filter((item) => item.title.toLowerCase().includes(q));
}
