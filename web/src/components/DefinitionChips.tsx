import { useState } from 'react';
import type { Definition, HashtagKind, MentionKind } from '@shotlist/core';
import { useStore } from '../store';

const MENTION_KINDS: MentionKind[] = ['character', 'scene', 'ingredient', 'frame'];
const HASHTAG_KINDS: HashtagKind[] = ['style', 'camera', 'composition', 'ambience'];

function DefEditor({ def, onClose }: { def: Definition; onClose: () => void }) {
  const update = useStore((s) => s.updateDefinition);
  const remove = useStore((s) => s.removeDefinition);
  const kinds = def.sigil === '@' ? MENTION_KINDS : HASHTAG_KINDS;

  return (
    <div className="def-pop" onMouseLeave={onClose}>
      <div className="def-pop-row">
        <select
          value={def.sigil}
          onChange={(e) => {
            const sigil = e.target.value as '@' | '#';
            const kind = sigil === '@' ? MENTION_KINDS[0] : HASHTAG_KINDS[0];
            update(def.id, { sigil, kind } as Partial<Definition>);
          }}
        >
          <option value="@">@ mention</option>
          <option value="#"># hashtag</option>
        </select>
        <select value={def.kind} onChange={(e) => update(def.id, { kind: e.target.value } as Partial<Definition>)}>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select value={def.scope} onChange={(e) => update(def.id, { scope: e.target.value as Definition['scope'] })}>
          <option value="global">global</option>
          <option value="heading">heading</option>
          <option value="local">local</option>
        </select>
      </div>
      <input value={def.name} placeholder="name" onChange={(e) => update(def.id, { name: e.target.value })} />
      <textarea
        value={def.description}
        rows={2}
        placeholder="description"
        onChange={(e) => update(def.id, { description: e.target.value })}
      />
      <button className="ghost" onClick={() => remove(def.id)}>
        Remove
      </button>
    </div>
  );
}

function DefChip({ def }: { def: Definition }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="def-chip-wrap">
      <button className={`def-chip ${def.sigil === '@' ? 'mention' : 'hashtag'}`} onClick={() => setOpen((v) => !v)}>
        <span className="def-chip-kind">{def.kind}</span>
        {def.sigil}
        {def.name}
      </button>
      {open && <DefEditor def={def} onClose={() => setOpen(false)} />}
    </span>
  );
}

export function DefinitionChips() {
  const defs = useStore((s) => s.doc?.definitions ?? []);
  const add = useStore((s) => s.addDefinition);
  return (
    <div className="def-chips">
      {defs.map((d) => (
        <DefChip key={d.id} def={d} />
      ))}
      <button className="def-add" onClick={add}>
        + definition
      </button>
    </div>
  );
}
