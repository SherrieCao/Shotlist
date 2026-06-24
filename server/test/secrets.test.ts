import { describe, expect, it } from 'vitest';
import { SecretStore } from '../src/secrets/store.js';

describe('SecretStore (write-only)', () => {
  it('reports masked status, never values', () => {
    const secrets = new SecretStore();
    const status = secrets.status();
    expect(status.flux).toBe('not set');
    expect(status.fal).toBe('not set');

    secrets.set('flux', 'sk-secret-value');
    expect(secrets.status().flux).toBe('set');
    // The masked status object exposes only 'set' / 'not set', never the value.
    expect(JSON.stringify(secrets.status())).not.toContain('sk-secret-value');
  });

  it('accepts catalog provider ids (incl. hosting services)', () => {
    const secrets = new SecretStore();
    secrets.set('fal', 'k');
    secrets.set('together', 'k');
    expect(secrets.has('fal')).toBe(true);
  });

  it('rejects ids not in the catalog', () => {
    expect(() => new SecretStore().set('not-a-provider', 'x')).toThrow(/unknown provider id/);
  });
});
