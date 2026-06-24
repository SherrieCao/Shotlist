import { describe, expect, it } from 'vitest';
import { MockImageProvider, MockTextProvider, MockVideoProvider } from '../src/providers/mock.js';
import { ProviderRegistry } from '../src/providers/registry.js';
import { createProviderRegistry } from '../src/providers.config.js';
import { SecretStore } from '../src/secrets/store.js';

describe('Mock provider', () => {
  it('produces deterministic text rewrites', async () => {
    const text = new MockTextProvider();
    const a = await text.complete({ model: 'mock', prompt: 'DESCRIPTION: a corgi at the airport' });
    const b = await text.complete({ model: 'mock', prompt: 'DESCRIPTION: a corgi at the airport' });
    expect(a).toBe(b);
    expect(a).toContain('a corgi at the airport');
  });

  it('produces a deterministic image data URI', async () => {
    const image = new MockImageProvider();
    const a = await image.generate({ model: 'mock', prompt: 'a corgi' });
    const b = await image.generate({ model: 'mock', prompt: 'a corgi' });
    expect(a.url).toBe(b.url);
    expect(a.url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(a.meta?.kind).toBe('mock-image');
  });

  it('different prompts yield different frames', async () => {
    const image = new MockImageProvider();
    const a = await image.generate({ model: 'mock', prompt: 'a corgi' });
    const b = await image.generate({ model: 'mock', prompt: 'a hedgehog' });
    expect(a.url).not.toBe(b.url);
  });

  it('mock video carries clip metadata', async () => {
    const video = new MockVideoProvider();
    const result = await video.generate({ model: 'mock', prompt: 'a corgi', audio: true });
    expect(result.meta).toMatchObject({ kind: 'mock-video', clipSeconds: 8, audio: true });
  });
});

describe('ProviderRegistry', () => {
  it('falls back to Mock when no keys are set', () => {
    const registry = createProviderRegistry(new SecretStore());
    // The default config names "flux"/"veo"/"gemini" — no keys, all fall back to mock.
    expect(registry.image('flux').id).toBe('mock');
    expect(registry.video('veo').id).toBe('mock');
    expect(registry.text('gemini').id).toBe('mock');
    expect(registry.has('image', 'mock')).toBe(true);
  });

  it('brings a hosting provider online once its key is set', () => {
    const secrets = new SecretStore();
    secrets.set('fal', 'test-key');
    const registry = createProviderRegistry(secrets);
    expect(registry.image('fal').id).toBe('fal'); // real image adapter, not mock
    expect(registry.video('fal').id).toBe('fal'); // real video adapter, not mock
    expect(registry.has('image', 'fal')).toBe(true);
    expect(registry.has('video', 'fal')).toBe(true);
  });

  it('resolves registered providers by id', () => {
    const mock = new MockImageProvider();
    const registry = new ProviderRegistry({ text: new MockTextProvider(), image: mock, video: new MockVideoProvider() });
    registry.registerImage(mock);
    expect(registry.image('mock')).toBe(mock);
    expect(registry.list().some((p) => p.modality === 'image')).toBe(true);
  });
});
