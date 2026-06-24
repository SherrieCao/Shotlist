import type { Editor, Range } from '@tiptap/core';
import type { HashtagKind, MentionKind, AudioKind } from '@shotlist/core';
import { useStore } from '../../store';

export interface SlashItem {
  group: string;
  title: string;
  run: (editor: Editor, range: Range) => void;
}

function newShotId(): string {
  return `shot-${crypto.randomUUID().slice(0, 8)}`;
}

function mentionItem(title: string, kind: MentionKind): SlashItem {
  return {
    group: 'Mention  @',
    title,
    run: (editor, range) => {
      const name = useStore.getState().addDefinitionOfKind('@', kind);
      editor.chain().focus().insertContentAt(range, `@${name} `).run();
    },
  };
}

function hashtagItem(title: string, kind: HashtagKind): SlashItem {
  return {
    group: 'Hashtag  #',
    title,
    run: (editor, range) => {
      const name = useStore.getState().addDefinitionOfKind('#', kind);
      editor.chain().focus().insertContentAt(range, `#${name} `).run();
    },
  };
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
          attrs: { shotId: newShotId() },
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
