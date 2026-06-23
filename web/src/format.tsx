import type { ReactNode } from 'react';
import type { ShotStatus } from '@shotlist/core';

export const STATUS_LABEL: Record<ShotStatus, string> = {
  idle: 'Idle',
  'generating-image': 'Generating image…',
  'image-ready': 'Image ready',
  'generating-video': 'Generating video…',
  'video-ready': 'Video ready',
  outdated: 'Outdated',
  error: 'Error',
};

const REF_RE = /([@#][\p{L}\p{N}_-]+)/u;

/** Render text with @mentions / #hashtags highlighted. */
export function renderRefs(text: string): ReactNode[] {
  return text.split(REF_RE).map((part, i) => {
    if (part.startsWith('@')) return <span key={i} className="ref mention">{part}</span>;
    if (part.startsWith('#')) return <span key={i} className="ref hashtag">{part}</span>;
    return <span key={i}>{part}</span>;
  });
}
