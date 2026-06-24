import { forwardRef, useEffect, useImperativeHandle, useState, type ReactNode } from 'react';
import type { SlashItem } from '../editor/slash/items';

export interface SlashMenuListHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export const SlashMenuList = forwardRef<
  SlashMenuListHandle,
  { items: SlashItem[]; command: (item: SlashItem) => void }
>(function SlashMenuList({ items, command }, ref) {
  const [selected, setSelected] = useState(0);
  useEffect(() => setSelected(0), [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!items.length) return false;
      if (event.key === 'ArrowDown') {
        setSelected((s) => (s + 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowUp') {
        setSelected((s) => (s - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === 'Enter') {
        const item = items[selected];
        if (item) command(item);
        return true;
      }
      return false;
    },
  }));

  if (!items.length) return null;

  const rows: ReactNode[] = [];
  let lastGroup = '';
  items.forEach((item, i) => {
    if (item.group !== lastGroup) {
      rows.push(
        <div key={`g-${item.group}`} className="slash-group">
          {item.group}
        </div>,
      );
      lastGroup = item.group;
    }
    rows.push(
      <button
        key={i}
        className={`slash-item ${i === selected ? 'sel' : ''}`}
        onMouseEnter={() => setSelected(i)}
        onMouseDown={(e) => {
          e.preventDefault();
          command(item);
        }}
      >
        {item.title}
      </button>,
    );
  });

  return <div className="slash-menu">{rows}</div>;
});
