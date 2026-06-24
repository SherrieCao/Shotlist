/**
 * fal.ai image adapter — POST https://fal.run/<model> with `Authorization: Key`.
 * Key is read lazily. UNTESTED without a live key — verify against a real key.
 */

import { providerHttpError } from './httpError.js';
import type { ImageProvider, ImageRequest, MediaResult } from './types.js';

export class FalImageProvider implements ImageProvider {
  readonly id = 'fal';
  // Only the first reference image is forwarded below, so declare 1 honestly.
  readonly maxReferenceImages = 1;
  readonly models: readonly string[];
  constructor(
    private readonly getKey: () => string | undefined,
    models: readonly string[],
  ) {
    this.models = models;
  }

  async generate(req: ImageRequest): Promise<MediaResult> {
    const key = this.getKey();
    if (!key) throw new Error('no API key for fal');
    const res = await fetch(`https://fal.run/${req.model}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Key ${key}` },
      body: JSON.stringify({
        prompt: req.prompt,
        ...(req.referenceImages && req.referenceImages.length > 0 ? { image_url: req.referenceImages[0] } : {}),
      }),
    });
    if (!res.ok) throw await providerHttpError('fal', res);
    const data = (await res.json()) as { images?: { url?: string }[] };
    const url = data.images?.[0]?.url;
    if (!url) throw new Error('fal: no image in response');
    return { url, mime: 'image/png', meta: { provider: 'fal', model: req.model } };
  }
}
