/**
 * fal.ai image adapter — POST https://fal.run/<model> with `Authorization: Key`.
 * Key is read lazily. UNTESTED without a live key — verify against a real key.
 */

import { providerHttpError } from './httpError.js';
import type { ImageProvider, ImageRequest, MediaResult, VideoProvider, VideoRequest } from './types.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class FalImageProvider implements ImageProvider {
  readonly id = 'fal';
  readonly maxReferenceImages = 4;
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
    const refs = req.referenceImages ?? [];
    const res = await fetch(`https://fal.run/${req.model}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Key ${key}` },
      // fal image models disagree on the field name: edit/multi-ref models
      // (nano-banana) take `image_urls` (array); single-image models (kontext)
      // take `image_url`. Send both when refs exist; models ignore the extra one.
      body: JSON.stringify({
        prompt: req.prompt,
        ...(refs.length > 0 ? { image_url: refs[0], image_urls: refs } : {}),
      }),
    });
    if (!res.ok) throw await providerHttpError('fal', res);
    const data = (await res.json()) as { images?: { url?: string }[] };
    const url = data.images?.[0]?.url;
    if (!url) throw new Error('fal: no image in response');
    return { url, mime: 'image/png', meta: { provider: 'fal', model: req.model } };
  }
}

/**
 * fal.ai video via the async queue API: submit → poll status → fetch result.
 * The first frame (req.image) is forwarded as image_url for image-to-video /
 * reference models. Video can take minutes, so this blocks until done or the
 * timeout — the orchestrator awaits it while streaming `generating-video`.
 *
 * UNTESTED without a live key — follows fal's documented queue pattern.
 */
export class FalVideoProvider implements VideoProvider {
  readonly id = 'fal';
  readonly clipSeconds = 5;
  readonly supportsAudio = true;
  readonly models: readonly string[];
  constructor(
    private readonly getKey: () => string | undefined,
    models: readonly string[],
  ) {
    this.models = models;
  }

  async generate(req: VideoRequest): Promise<MediaResult> {
    const key = this.getKey();
    if (!key) throw new Error('no API key for fal');
    const auth = { Authorization: `Key ${key}` };

    const submit = await fetch(`https://queue.fal.run/${req.model}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      // image-to-video models take `image_url` (first frame); reference-to-video
      // models (e.g. seedance) take `image_urls` (array). Send both as available.
      body: JSON.stringify({
        prompt: req.prompt,
        ...(req.image ? { image_url: req.image } : {}),
        ...(req.referenceImages && req.referenceImages.length > 0 ? { image_urls: req.referenceImages } : {}),
        ...(req.resolution ? { resolution: req.resolution } : {}),
        ...(req.duration ? { duration: req.duration } : {}),
      }),
    });
    if (!submit.ok) throw await providerHttpError('fal', submit);
    const job = (await submit.json()) as { status_url?: string; response_url?: string };
    if (!job.status_url || !job.response_url) throw new Error('fal: missing queue URLs in submit response');

    const deadline = Date.now() + 6 * 60 * 1000; // 6 min
    for (;;) {
      if (Date.now() > deadline) throw new Error('fal: video generation timed out');
      await sleep(3000);
      const st = await fetch(job.status_url, { headers: auth });
      if (!st.ok) throw await providerHttpError('fal', st);
      const status = (await st.json()) as { status?: string };
      if (status.status === 'COMPLETED') break;
      if (status.status === 'FAILED' || status.status === 'ERROR') throw new Error('fal: video generation failed');
    }

    const res = await fetch(job.response_url, { headers: auth });
    if (!res.ok) throw await providerHttpError('fal', res);
    const data = (await res.json()) as { video?: { url?: string }; videos?: { url?: string }[] };
    const url = data.video?.url ?? data.videos?.[0]?.url;
    if (!url) throw new Error('fal: no video in response');
    return { url, mime: 'video/mp4', meta: { provider: 'fal', model: req.model } };
  }
}
