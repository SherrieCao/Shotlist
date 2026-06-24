import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';

export interface RefItem {
  kind: 'ref' | 'create';
  name: string;
  defKind?: string;
  sigil: '@' | '#';
}

export interface RefSuggestHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export const RefSuggestList = forwardRef<RefSuggestHandle, { items: RefItem[]; command: (item: RefItem) => void }>(
  function RefSuggestList({ items, command }, ref) {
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
        if (event.key === 'Enter' || event.key === 'Tab') {
          const item = items[selected];
          if (item) command(item);
          return true;
        }
        return false;
      },
    }));

    if (!items.length) return null;

    return (
      <div className="slash-menu">
        {items.map((item, i) => (
          <button
            key={i}
            className={`slash-item ${i === selected ? 'sel' : ''}`}
            onMouseEnter={() => setSelected(i)}
            onMouseDown={(e) => {
              e.preventDefault();
              command(item);
            }}
          >
            {item.kind === 'create' ? (
              <>
                + Create “{item.sigil}
                {item.name}”
              </>
            ) : (
              <>
                {item.sigil}
                {item.name}
                {item.defKind && <span className="ref-hint"> · {item.defKind}</span>}
              </>
            )}
          </button>
        ))}
      </div>
    );
  },
);
