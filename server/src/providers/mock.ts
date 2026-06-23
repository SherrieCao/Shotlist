/**
 * Mock provider (ARCHITECTURE §5) — keyless, deterministic, network-free.
 *
 * Lets the repo clone-and-run with no API keys: images/videos become inline SVG
 * placeholder frames (colored deterministically from the prompt), and text
 * completions become a deterministic readable rewrite. Same input → same output
 * (no randomness, no clock), so generation is reproducible in tests.
 */

import type {
  ImageProvider,
  ImageRequest,
  MediaResult,
  TextProvider,
  TextRequest,
  VideoProvider,
  VideoRequest,
} from './types.js';

/** FNV-1a → a stable hue in [0, 360) from a seed string. */
function hue(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return Math.abs(h) % 360;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Extract the DESCRIPTION line from a structured prompt, else the first line. */
function describe(prompt: string): string {
  const match = prompt.match(/DESCRIPTION:\s*(.+)/);
  const line = match?.[1] ?? prompt.split('\n')[0] ?? prompt;
  return line.trim();
}

/** Build a deterministic SVG placeholder frame as a data URI. */
function placeholderFrame(seed: string, label: string, badge: string): MediaResult {
  const h = hue(seed);
  const caption = escapeXml(label.length > 80 ? `${label.slice(0, 77)}…` : label);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${h} 60% 55%)"/>
    <stop offset="1" stop-color="hsl(${(h + 40) % 360} 55% 35%)"/>
  </linearGradient></defs>
  <rect width="640" height="360" fill="url(#g)"/>
  <text x="24" y="44" font-family="ui-sans-serif,system-ui,sans-serif" font-size="20" font-weight="700" fill="rgba(255,255,255,.92)">${escapeXml(badge)}</text>
  <foreignObject x="24" y="120" width="592" height="200">
    <div xmlns="http://www.w3.org/1999/xhtml" style="font:600 26px/1.35 ui-sans-serif,system-ui,sans-serif;color:rgba(255,255,255,.96)">${caption}</div>
  </foreignObject>
</svg>`;
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, mime: 'image/svg+xml' };
}

export class MockTextProvider implements TextProvider {
  readonly id = 'mock';
  readonly models = ['mock'] as const;

  async complete(req: TextRequest): Promise<string> {
    return `A cinematic rendering of: ${describe(req.prompt)}`;
  }
}

export class MockImageProvider implements ImageProvider {
  readonly id = 'mock';
  readonly models = ['mock'] as const;
  readonly maxReferenceImages = 4;

  async generate(req: ImageRequest): Promise<MediaResult> {
    const result = placeholderFrame(req.prompt, describe(req.prompt), 'MOCK · IMAGE');
    return { ...result, meta: { kind: 'mock-image', referenceImages: req.referenceImages?.length ?? 0 } };
  }
}

export class MockVideoProvider implements VideoProvider {
  readonly id = 'mock';
  readonly models = ['mock'] as const;
  readonly clipSeconds = 8;
  readonly supportsAudio = true;

  async generate(req: VideoRequest): Promise<MediaResult> {
    const result = placeholderFrame(req.prompt, describe(req.prompt), `MOCK · ▶ ${this.clipSeconds}s`);
    // A poster frame stands in for the clip in the keyless demo.
    return { ...result, meta: { kind: 'mock-video', clipSeconds: this.clipSeconds, audio: req.audio ?? false } };
  }
}
