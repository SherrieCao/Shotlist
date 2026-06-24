import { useState } from 'react';
import { useStore } from '../store';

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}
function DownloadIcon() {
  return (
    <svg {...svgProps}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}
function SlidersIcon() {
  return (
    <svg {...svgProps}>
      <line x1="4" y1="8" x2="20" y2="8" />
      <line x1="4" y1="16" x2="20" y2="16" />
      <circle cx="9" cy="8" r="2.2" fill="var(--surface)" />
      <circle cx="15" cy="16" r="2.2" fill="var(--surface)" />
    </svg>
  );
}
function ChatIcon() {
  return (
    <svg {...svgProps}>
      <path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z" />
    </svg>
  );
}

export function Toolbar() {
  const agentOpen = useStore((s) => s.agentOpen);
  const toggleAgent = useStore((s) => s.toggleAgent);
  const togglePlayer = useStore((s) => s.togglePlayer);
  const toggleSettings = useStore((s) => s.toggleSettings);
  const [downloadOpen, setDownloadOpen] = useState(false);

  return (
    <div className="toolbar">
      <button className="icon-btn" title="Preview player" onClick={togglePlayer}>
        <PlayIcon />
      </button>

      <span className="download-wrap">
        <button className="icon-btn" title="Download" onClick={() => setDownloadOpen((v) => !v)}>
          <DownloadIcon />
        </button>
        {downloadOpen && (
          <span className="download-menu" onMouseLeave={() => setDownloadOpen(false)}>
            <a href="/api/export/json" onClick={() => setDownloadOpen(false)}>
              JSON project
            </a>
            <button disabled title="Needs FFmpeg export (later)">
              Video (soon)
            </button>
            <button disabled title="Needs FFmpeg export (later)">
              Clips zip (soon)
            </button>
          </span>
        )}
      </span>

      <button className="icon-btn" title="Settings" onClick={toggleSettings}>
        <SlidersIcon />
      </button>
      <button className={`icon-btn ${agentOpen ? 'active' : ''}`} title="Agent" onClick={toggleAgent}>
        <ChatIcon />
      </button>
    </div>
  );
}
