import { Extension } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import { ReactRenderer } from '@tiptap/react';
import Suggestion from '@tiptap/suggestion';
import { SlashMenuList, type SlashMenuListHandle } from '../../components/SlashMenuList';
import { filterSlashItems, type SlashItem } from './items';

/** The categorized `/` menu: New Shot · Mention · Hashtag · Audio. */
export const Slash = Extension.create({
  name: 'slash',

  addProseMirrorPlugins() {
    return [
      Suggestion<SlashItem>({
        editor: this.editor,
        pluginKey: new PluginKey('slashSuggestion'),
        char: '/',
        command: ({ editor, range, props }) => props.run(editor, range),
        items: ({ query }) => filterSlashItems(query),
        render: () => {
          let component: ReactRenderer<SlashMenuListHandle> | null = null;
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
              component = new ReactRenderer(SlashMenuList, { props, editor: props.editor });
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
      }),
    ];
  },
});
