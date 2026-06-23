/**
 * Provider registry (ARCHITECTURE §5).
 *
 * Resolves a providerId (from the core's resolved pipeline config) to a concrete
 * adapter per modality. Unregistered providers transparently fall back to the
 * supplied fallback (the Mock), so the default keyless config works even though
 * its providerIds name real services that aren't configured.
 */

import type { ImageProvider, Modality, TextProvider, VideoProvider } from './types.js';

export interface ProviderFallback {
  text: TextProvider;
  image: ImageProvider;
  video: VideoProvider;
}

export interface ProviderInfo {
  id: string;
  modality: Modality;
  models: readonly string[];
}

export class ProviderRegistry {
  private readonly textProviders = new Map<string, TextProvider>();
  private readonly imageProviders = new Map<string, ImageProvider>();
  private readonly videoProviders = new Map<string, VideoProvider>();

  constructor(private readonly fallback: ProviderFallback) {}

  registerText(p: TextProvider): this {
    this.textProviders.set(p.id, p);
    return this;
  }
  registerImage(p: ImageProvider): this {
    this.imageProviders.set(p.id, p);
    return this;
  }
  registerVideo(p: VideoProvider): this {
    this.videoProviders.set(p.id, p);
    return this;
  }

  /** Resolve a text provider by id, falling back to the Mock. */
  text(id?: string): TextProvider {
    return (id ? this.textProviders.get(id) : undefined) ?? this.fallback.text;
  }
  image(id?: string): ImageProvider {
    return (id ? this.imageProviders.get(id) : undefined) ?? this.fallback.image;
  }
  video(id?: string): VideoProvider {
    return (id ? this.videoProviders.get(id) : undefined) ?? this.fallback.video;
  }

  /** Whether a concrete (non-fallback) adapter is registered for an id+modality. */
  has(modality: Modality, id: string): boolean {
    const map =
      modality === 'text' ? this.textProviders : modality === 'image' ? this.imageProviders : this.videoProviders;
    return map.has(id);
  }

  /** Every registered provider, for the settings model-picker. */
  list(): ProviderInfo[] {
    const out: ProviderInfo[] = [];
    for (const p of this.textProviders.values()) out.push({ id: p.id, modality: 'text', models: p.models });
    for (const p of this.imageProviders.values()) out.push({ id: p.id, modality: 'image', models: p.models });
    for (const p of this.videoProviders.values()) out.push({ id: p.id, modality: 'video', models: p.models });
    return out;
  }
}
