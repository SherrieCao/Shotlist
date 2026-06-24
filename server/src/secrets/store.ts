/**
 * Secret store (ARCHITECTURE §8) — write-only over the wire.
 *
 * Keys come from the environment and from runtime `set()` calls, keyed by
 * provider id (from the catalog). The store can report whether a key is set but
 * NEVER returns key values to anything that serializes to the client.
 * `status()` is the only thing a route may expose.
 */

import { PROVIDER_CATALOG } from '../providers/catalog.js';

const ENV_BY_ID = new Map(PROVIDER_CATALOG.filter((p) => p.envVar).map((p) => [p.id, p.envVar as string]));
const KNOWN_IDS = new Set(PROVIDER_CATALOG.map((p) => p.id));

export class SecretStore {
  private readonly overrides = new Map<string, string>();

  /** Internal use only (adapter construction) — never expose via a route. */
  get(id: string): string | undefined {
    const override = this.overrides.get(id);
    if (override) return override;
    const env = ENV_BY_ID.get(id);
    return env ? process.env[env] : undefined;
  }

  has(id: string): boolean {
    return Boolean(this.get(id));
  }

  /** Set a key from a PUT /settings request. Rejects ids not in the catalog. */
  set(id: string, value: string): void {
    if (!KNOWN_IDS.has(id)) throw new Error(`unknown provider id: ${id}`);
    this.overrides.set(id, value);
  }

  /** Masked status — the only key information that may leave the server. */
  status(): Record<string, 'set' | 'not set'> {
    const out: Record<string, 'set' | 'not set'> = {};
    for (const p of PROVIDER_CATALOG) out[p.id] = this.has(p.id) ? 'set' : 'not set';
    return out;
  }
}
