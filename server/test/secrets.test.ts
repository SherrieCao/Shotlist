import { describe, expect, it } from 'vitest';
import { SecretStore } from '../src/secrets/store.js';

describe('SecretStore (write-only)', () => {
  it('reports masked status, never values', () => {
    const secrets = new SecretStore();
    expect(secrets.status()).toEqual({ gemini: 'not set', flux: 'not set', veo: 'not set', runway: 'not set' });

    secrets.set('flux', 'sk-secret-value');
    expect(secrets.status().flux).toBe('set');
    // The masked status object exposes only 'set' / 'not set', never the value.
    expect(JSON.stringify(secrets.status())).not.toContain('sk-secret-value');
  });

  it('rejects unknown key ids', () => {
    expect(() => new SecretStore().set('openai', 'x')).toThrow(/unknown key id/);
  });
});
