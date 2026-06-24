import { Extension } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import { ReactRenderer } from '@tiptap/react';
import Suggestion from '@tiptap/suggestion';
import { RefSuggestList, type RefItem, type RefSuggestHandle } from '../../components/RefSuggestList';
import { useStore } from '../../store';

/**
 * Type-to-define. Typing `@` / `#` opens a popup listing matching definitions
 * (to autocomplete a reference) plus a "Create '@name'" option when the name is
 * new — which inserts the reference and drops a fresh definition line at the top
 * of the document (Doki's inline definition flow).
 *
 * References are literal text styled by ReferenceHighlight, so inserting one is
 * just inserting `@name ` — no node/mark needed.
 */
function newDefId(): string {
  return `def-${crypto.randomUUID().slice(0, 8)}`;
}

function buildItems(sigil: '@' | '#', query: string): RefItem[] {
  const defs = useStore.getState().doc?.definitions ?? [];
  const q = query.toLowerCase();
  const matches = defs.filter((d) => d.sigil === sigil && d.name.toLowerCase().includes(q));
  const exact = matches.some((d) => d.name.toLowerCase() === q);
  const items: RefItem[] = matches.map((d) => ({ kind: 'ref', name: d.name, defKind: d.kind, sigil }));
  if (query.trim().length > 0 && !exact) items.push({ kind: 'create', name: query.trim(), sigil });
  return items;
}

export const RefSuggest = Extension.create({
  name: 'refSuggest',

  addProseMirrorPlugins() {
    const editor = this.editor;

    const make = (sigil: '@' | '#') =>
      Suggestion<RefItem>({
        editor,
        pluginKey: new PluginKey(sigil === '@' ? 'mentionSuggest' : 'hashtagSuggest'),
        char: sigil,
        items: ({ query }) => buildItems(sigil, query),
        command: ({ editor: ed, range, props }) => {
          if (props.kind === 'create') {
            // Turn the line being typed into a definition line, in place.
            ed.chain()
              .focus()
              .insertContentAt(range, {
                type: 'definition',
                attrs: {
                  definitionId: newDefId(),
                  sigil,
                  kind: sigil === '@' ? 'character' : 'style',
                  name: props.name,
                  scope: 'global',
                },
                content: [{ type: 'text', text: 'description…' }],
              })
              .run();
          } else {
            // Existing definition → insert a reference to it.
            ed.chain().focus().insertContentAt(range, `${sigil}${props.name} `).run();
          }
        },
        render: () => {
          let component: ReactRenderer<RefSuggestHandle> | null = null;
          let popup: HTMLDivElement | null = null;

          const place = (rect: (() => DOMRect | null) | null | undefined) => {
            if (!popup || !rect) return;
            const r = rect();
            if (!r) return;
            popup.style.position = 'fixed';
            popup.style.left = `${r.left}px`;
            popup.style.top = `${r.bottom + 4}px`;
            popup.style.zIndex = '50';
          };

          return {
            onStart: (props) => {
              component = new ReactRenderer(RefSuggestList, { props, editor: props.editor });
              popup = document.createElement('div');
              document.body.appendChild(popup);
              popup.appendChild(component.element);
              place(props.clientRect);
            },
            onUpdate: (props) => {
              component?.updateProps(props);
              place(props.clientRect);
            },
            onKeyDown: (props) => {
              if (props.event.key === 'Escape') return true;
              return component?.ref?.onKeyDown(props) ?? false;
            },
            onExit: () => {
              popup?.remove();
              component?.destroy();
              popup = null;
              component = null;
            },
          };
        },
      });

    return [make('@'), make('#')];
  },
});
