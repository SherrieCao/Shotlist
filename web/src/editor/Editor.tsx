import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useState } from 'react';
import GlobalDragHandle from 'tiptap-extension-global-drag-handle';
import { useStore } from '../store';
import { coreToTiptap, type PMDoc } from './convert';
import { Audio } from './extensions/Audio';
import { Definition } from './extensions/Definition';
import { ReferenceHighlight } from './extensions/ReferenceHighlight';
import { RefSuggest } from './extensions/RefSuggest';
import { Shot } from './extensions/Shot';
import { Slash } from './slash/Slash';

/**
 * The TipTap editor. Initialized once from the document; on every change it
 * syncs structure + promptText back to the store (which debounce-saves). The
 * store is never pushed back into the editor content, so there's no loop —
 * generation results reach shots via the store-subscribed NodeViews.
 */
export function Editor() {
  const syncFromEditor = useStore((s) => s.syncFromEditor);

  // Snapshot the document once for the editor's initial content.
  const [initial] = useState<PMDoc>(() => {
    const doc = useStore.getState().doc;
    return doc ? coreToTiptap(doc) : { type: 'doc', content: [{ type: 'paragraph' }] };
  });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        code: false,
        strike: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        dropcursor: { color: '#c2562a', width: 3, class: 'sl-dropcursor' },
      }),
      Shot,
      Definition,
      Audio,
      ReferenceHighlight,
      Slash,
      RefSuggest,
      // Notion-style gutter handle: hover a block, grab ⠿, drag to reorder.
      GlobalDragHandle.configure({ dragHandleWidth: 24, scrollTreshold: 100 }),
    ],
    content: initial,
    onUpdate: ({ editor }) => syncFromEditor(editor.getJSON() as PMDoc),
  });

  if (!editor) return null;
  return <EditorContent editor={editor} className="editor" />;
}
