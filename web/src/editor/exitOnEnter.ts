import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

/**
 * Enter inside a card (shot/definition) exits it: insert an empty paragraph
 * right after the node and move the cursor there, so the user starts a new line
 * in the document rather than splitting the card. (Shift+Enter still inserts a
 * line break inside the card via the default HardBreak shortcut.)
 */
export function exitToNewParagraph(editor: Editor, nodeName: string): boolean {
  if (!editor.isActive(nodeName)) return false;
  return editor.commands.command(({ tr, state, dispatch }) => {
    const { $from } = state.selection;
    if ($from.parent.type.name !== nodeName) return false;
    const paragraph = state.schema.nodes.paragraph?.createAndFill();
    if (!paragraph) return false;
    const after = $from.after();
    if (dispatch) {
      tr.insert(after, paragraph);
      tr.setSelection(TextSelection.create(tr.doc, after + 1));
      dispatch(tr.scrollIntoView());
    }
    return true;
  });
}
