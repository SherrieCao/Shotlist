/**
 * Generic OpenAI-compatible adapters (text + image). Covers Together AI,
 * OpenRouter, OpenAI, and Gemini's compat endpoint — anything that speaks
 * `/chat/completions` and `/images/generations`. Key is read lazily so runtime
 * key changes take effect without rebuilding.
 *
 * UNTESTED without a live key — verify against a real provider.
 */

import type { ImageProvider, ImageRequest, MediaResult, TextProvider, TextRequest } from './types.js';

type GetKey = () => string | undefined;

export class OpenAICompatTextProvider implements TextProvider {
  readonly models: readonly string[];
  constructor(
    readonly id: string,
    private readonly baseUrl: string,
    private readonly getKey: GetKey,
    models: readonly string[],
  ) {
    this.models = models;
  }

  async complete(req: TextRequest): Promise<string> {
    const key = this.getKey();
    if (!key) throw new Error(`no API key for ${this.id}`);
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: req.model,
        messages: [
          ...(req.system ? [{ role: 'system', content: req.system }] : []),
          { role: 'user', content: req.prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`${this.id} text ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? '';
  }
}

export class OpenAICompatImageProvider implements ImageProvider {
  readonly maxReferenceImages = 4;
  readonly models: readonly string[];
  constructor(
    readonly id: string,
    private readonly baseUrl: string,
    private readonly getKey: GetKey,
    models: readonly string[],
  ) {
    this.models = models;
  }

  async generate(req: ImageRequest): Promise<MediaResult> {
    const key = this.getKey();
    if (!key) throw new Error(`no API key for ${this.id}`);
    const res = await fetch(`${this.baseUrl}/images/generations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: req.model, prompt: req.prompt, n: 1 }),
    });
    if (!res.ok) throw new Error(`${this.id} image ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { data?: { url?: string; b64_json?: string }[] };
    const item = data.data?.[0];
    if (item?.url) return { url: item.url, mime: 'image/png' };
    if (item?.b64_json) return { url: `data:image/png;base64,${item.b64_json}`, mime: 'image/png' };
    throw new Error(`${this.id}: no image in response`);
  }
}
