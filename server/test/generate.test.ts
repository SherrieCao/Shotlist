import { collectShotIds, locateShot } from '@shotlist/core';
import { describe, expect, it } from 'vitest';
import { runGeneration, type GenEvent } from '../src/orchestrator/generate.js';
import { createProviderRegistry } from '../src/providers.config.js';
import { SecretStore } from '../src/secrets/store.js';
import { ProjectStore } from '../src/state/project.js';
import { sampleDocument } from '../src/state/sample.js';

async function collect(iter: AsyncIterable<GenEvent>): Promise<GenEvent[]> {
  const out: GenEvent[] = [];
  for await (const e of iter) out.push(e);
  return out;
}

describe('runGeneration', () => {
  it('generates an image for a single shot and writes it onto the document', async () => {
    const store = new ProjectStore(sampleDocument());
    const registry = createProviderRegistry(new SecretStore());
    const events = await collect(runGeneration(store, registry, { shotId: 'shot-1', kind: 'image' }));

    expect(events.at(-1)).toEqual({ type: 'done' });
    expect(events.some((e) => e.type === 'status' && e.status === 'image-ready')).toBe(true);

    const shot = locateShot(store.get(), 'shot-1')?.shot;
    expect(shot?.status).toBe('image-ready');
    expect(shot?.variants[0]?.imageUrl?.startsWith('data:image/svg+xml,')).toBe(true);
    expect(shot?.variants[0]?.usedPrompt?.structured).toContain('@corgi');
  });

  it('video requires a first frame, then animates it', async () => {
    const store = new ProjectStore(sampleDocument());
    const registry = createProviderRegistry(new SecretStore());

    // Video before any image → error (no silent first-frame generation).
    const noImage = await collect(runGeneration(store, registry, { shotId: 'shot-1', kind: 'video' }));
    expect(noImage.some((e) => e.type === 'error')).toBe(true);

    // Generate the first frame, then video works.
    await collect(runGeneration(store, registry, { shotId: 'shot-1', kind: 'image' }));
    const withImage = await collect(runGeneration(store, registry, { shotId: 'shot-1', kind: 'video' }));
    const statuses = withImage.filter((e) => e.type === 'status').map((e) => (e as { status: string }).status);
    expect(statuses).toContain('generating-video');
    expect(statuses).toContain('video-ready');

    const shot = locateShot(store.get(), 'shot-1')?.shot;
    expect(shot?.variants[0]?.imageUrl).toBeDefined();
    expect(shot?.variants[0]?.videoUrl).toBeDefined();
  });

  it('generates every shot in a paragraph, in order', async () => {
    const store = new ProjectStore(sampleDocument());
    const registry = createProviderRegistry(new SecretStore());
    await collect(runGeneration(store, registry, { paragraphId: 'p-1', kind: 'image' }));

    for (const id of collectShotIds(store.get())) {
      expect(locateShot(store.get(), id)?.shot.status).toBe('image-ready');
    }
  });

  it('emits an error event for an unknown shot', async () => {
    const store = new ProjectStore(sampleDocument());
    const events = await collect(runGeneration(store, createProviderRegistry(new SecretStore()), { shotId: 'ghost', kind: 'image' }));
    expect(events.some((e) => e.type === 'error')).toBe(true);
  });
});
