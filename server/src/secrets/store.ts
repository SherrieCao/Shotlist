/**
 * Secret store (ARCHITECTURE §8) — write-only over the wire.
 *
 * Keys come from the environment and from runtime `set()` calls. The store can
 * report whether a key is set, but NEVER returns key values to any caller that
 * serializes to the client. `status()` is the only thing a route may expose.
 */

const KEY_ENV = {
  gemini: 'GEMINI_API_KEY',
  flux: 'FLUX_API_KEY',
  veo: 'VEO_API_KEY',
  runway: 'RUNWAY_API_KEY',
} as const satisfies Record<string, string>;

export type ProviderKeyId = keyof typeof KEY_ENV;

export const PROVIDER_KEY_IDS = Object.keys(KEY_ENV) as ProviderKeyId[];

function isKeyId(id: string): id is ProviderKeyId {
  return id in KEY_ENV;
}

export class SecretStore {
  private readonly overrides = new Map<ProviderKeyId, string>();

  /** Internal use only (provider construction) — never expose via a route. */
  get(id: ProviderKeyId): string | undefined {
    return this.overrides.get(id) ?? process.env[KEY_ENV[id]];
  }

  has(id: ProviderKeyId): boolean {
    return Boolean(this.get(id));
  }

  /** Set a key from a PUT /settings request. Rejects unknown ids. */
  set(id: string, value: string): void {
    if (!isKeyId(id)) throw new Error(`unknown key id: ${id}`);
    this.overrides.set(id, value);
  }

  /** Masked status — the only key information that may leave the server. */
  status(): Record<ProviderKeyId, 'set' | 'not set'> {
    const out = {} as Record<ProviderKeyId, 'set' | 'not set'>;
    for (const id of PROVIDER_KEY_IDS) out[id] = this.has(id) ? 'set' : 'not set';
    return out;
  }
}
