import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';

/**
 * The conversational "Shotlist Agent" panel (Doki's sidebar agent). A UI shell:
 * messages + input. Edits against the document arrive in a later phase via the
 * JSON edit API; for now replies are canned.
 */
export function AgentSidebar() {
  const messages = useStore((s) => s.agentMessages);
  const send = useStore((s) => s.sendAgentMessage);
  const toggle = useStore((s) => s.toggleAgent);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const submit = () => {
    const t = text.trim();
    if (t) {
      send(t);
      setText('');
    }
  };

  return (
    <aside className="agent">
      <div className="agent-head">
        <span className="title">✦ Shotlist Agent</span>
        <button className="icon-btn close" title="Close" onClick={toggle}>
          ✕
        </button>
      </div>

      <div className="agent-msgs">
        {messages.map((m, i) => (
          <div key={i} className={`agent-msg ${m.role}`}>
            {m.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="agent-input">
        <textarea
          rows={3}
          value={text}
          placeholder="Ask anything…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="agent-hint">Enter to send · Shift+Enter for a new line · shell only (edits land in a later phase)</div>
      </div>
    </aside>
  );
}
