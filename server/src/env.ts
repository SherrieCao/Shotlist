/**
 * Minimal .env loader (zero-dependency). Reads the repo-root `.env` once at
 * startup and populates `process.env` for any key not already set, so provider
 * keys can be configured persistently on disk (and show as `set` in Settings).
 *
 * Existing real environment variables always win over the file.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function loadDotenv(): void {
  // server/src/env.ts → repo root is two levels up.
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  let text: string;
  try {
    text = readFileSync(resolve(root, '.env'), 'utf8');
  } catch {
    return; // no .env — fine, keys can still come from the env or the UI.
  }

  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) process.env[key] = value;
  }
}
