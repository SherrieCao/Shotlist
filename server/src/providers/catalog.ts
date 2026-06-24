/**
 * Provider catalog — the companies and hosting services users can key in, with
 * suggested models per modality and (where we have a real adapter) how to call
 * them. Providers without a `text`/`image` adapter config are catalog-only:
 * selecting them stores the key + model but generation falls back to Mock until
 * a real adapter is added.
 *
 * NOTE: the real adapters (openai-compat, fal) are written from each API's
 * documented shape but are UNTESTED here (no live keys). Treat as a starting
 * point to verify against a real key.
 */

import type { Modality } from './types.js';

export type TextAdapter = { kind: 'openai-compat'; baseUrl: string };
export type ImageAdapter = { kind: 'openai-image'; baseUrl: string } | { kind: 'fal' };
export type VideoAdapter = { kind: 'fal' };

export interface CatalogProvider {
  id: string;
  name: string;
  /** Hosting service (many models behind one key) vs. a direct model company. */
  hosting: boolean;
  /** Suggested models per modality (free-text entry is also allowed). */
  models: Partial<Record<Modality, string[]>>;
  /** Env var that also supplies this key (optional). */
  envVar?: string;
  text?: TextAdapter;
  image?: ImageAdapter;
  video?: VideoAdapter;
}

export const PROVIDER_CATALOG: CatalogProvider[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    hosting: false,
    envVar: 'GEMINI_API_KEY',
    models: { text: ['gemini-2.5-flash', 'gemini-2.5-pro'] },
    text: { kind: 'openai-compat', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  },
  {
    id: 'openai',
    name: 'OpenAI',
    hosting: false,
    envVar: 'OPENAI_API_KEY',
    models: { text: ['gpt-4o', 'gpt-4o-mini'], image: ['gpt-image-1', 'dall-e-3'] },
    text: { kind: 'openai-compat', baseUrl: 'https://api.openai.com/v1' },
    image: { kind: 'openai-image', baseUrl: 'https://api.openai.com/v1' },
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    hosting: false,
    envVar: 'ANTHROPIC_API_KEY',
    models: { text: ['claude-sonnet-4-6', 'claude-opus-4-8', 'claude-haiku-4-5'] },
    // Messages API differs from OpenAI — no live adapter yet (Mock fallback).
  },
  {
    id: 'flux',
    name: 'Black Forest Labs (Flux)',
    hosting: false,
    envVar: 'FLUX_API_KEY',
    models: { image: ['flux-kontext-pro', 'flux-kontext-max', 'flux-pro-1.1'] },
    // Bespoke API — no live adapter yet (run Flux via fal/Together instead).
  },
  {
    id: 'veo',
    name: 'Google Veo',
    hosting: false,
    envVar: 'VEO_API_KEY',
    models: { video: ['veo-3-fast', 'veo-3'] },
  },
  {
    id: 'runway',
    name: 'Runway',
    hosting: false,
    envVar: 'RUNWAY_API_KEY',
    models: { video: ['gen4', 'gen3a-turbo'] },
  },
  {
    id: 'fal',
    name: 'fal',
    hosting: true,
    envVar: 'FAL_KEY',
    models: {
      // Text-to-image first (work from a prompt). flux-pro/kontext is an
      // image-EDITING model: it needs an input image, so it only works on
      // regenerate when a reference frame exists.
      image: ['fal-ai/flux/schnell', 'fal-ai/flux/dev', 'fal-ai/flux-pro/v1.1', 'fal-ai/flux-pro/kontext'],
      video: ['fal-ai/veo3', 'fal-ai/kling-video/v2/master/text-to-video', 'fal-ai/minimax/hailuo-02/standard/image-to-video'],
    },
    image: { kind: 'fal' },
    video: { kind: 'fal' },
  },
  {
    id: 'together',
    name: 'Together AI',
    hosting: true,
    envVar: 'TOGETHER_API_KEY',
    models: {
      text: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-72B-Instruct-Turbo'],
      image: ['black-forest-labs/FLUX.1-schnell', 'black-forest-labs/FLUX.1-dev'],
    },
    text: { kind: 'openai-compat', baseUrl: 'https://api.together.xyz/v1' },
    image: { kind: 'openai-image', baseUrl: 'https://api.together.xyz/v1' },
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    hosting: true,
    envVar: 'OPENROUTER_API_KEY',
    models: { text: ['anthropic/claude-sonnet-4.6', 'google/gemini-2.5-flash', 'openai/gpt-4o'] },
    text: { kind: 'openai-compat', baseUrl: 'https://openrouter.ai/api/v1' },
  },
  {
    id: 'replicate',
    name: 'Replicate',
    hosting: true,
    envVar: 'REPLICATE_API_TOKEN',
    models: { image: ['black-forest-labs/flux-kontext-pro'], video: ['google/veo-3'] },
    // Async prediction API — no live adapter yet (Mock fallback).
  },
];

export function catalogModalities(p: CatalogProvider): Modality[] {
  return (['text', 'image', 'video'] as Modality[]).filter((m) => (p.models[m]?.length ?? 0) > 0);
}
