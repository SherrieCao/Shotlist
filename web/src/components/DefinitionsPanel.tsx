import type { Definition, HashtagKind, MentionKind } from '@shotlist/core';
import { useStore } from '../store';

const MENTION_KINDS: MentionKind[] = ['character', 'scene', 'ingredient', 'frame'];
const HASHTAG_KINDS: HashtagKind[] = ['style', 'camera', 'composition', 'ambience'];

function DefRow({ def }: { def: Definition }) {
  const update = useStore((s) => s.updateDefinition);
  const remove = useStore((s) => s.removeDefinition);
  const kinds = def.sigil === '@' ? MENTION_KINDS : HASHTAG_KINDS;

  return (
    <div className="def">
      <div className="def-head">
        <span className="def-sigil">{def.sigil}</span>
        {def.name} <span className="def-kind">{def.kind}</span>
      </div>
      <div style={{ display: 'flex', gap: 'var(--s-1)', marginTop: 'var(--s-1)' }}>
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
      <input value={def.name} onChange={(e) => update(def.id, { name: e.target.value })} placeholder="name" />
      <textarea
        value={def.description}
        rows={2}
        onChange={(e) => update(def.id, { description: e.target.value })}
        placeholder="description"
      />
      <button className="ghost" style={{ marginTop: 'var(--s-1)' }} onClick={() => remove(def.id)}>
        Remove
      </button>
    </div>
  );
}

export function DefinitionsPanel() {
  const defs = useStore((s) => s.doc?.definitions ?? []);
  const add = useStore((s) => s.addDefinition);
  return (
    <div>
      <h2>Definitions</h2>
      {defs.map((d) => (
        <DefRow key={d.id} def={d} />
      ))}
      <button onClick={add} style={{ marginTop: 'var(--s-2)' }}>
        + Definition
      </button>
      <p className="hint">
        @mentions are nouns (character, scene…), #hashtags are adjectives (style, camera…). Reference them by name
        in a shot to pull in their description and keep generations consistent.
      </p>
    </div>
  );
}
