/**
 * Provider registration (ARCHITECTURE §5). The keyless Mock is always the
 * fallback; for each catalog provider that has a key set, a real adapter is
 * registered. Rebuild this (createProviderRegistry) whenever a key changes so
 * newly-keyed providers come online.
 */

import { PROVIDER_CATALOG } from './providers/catalog.js';
import { FalImageProvider, FalVideoProvider } from './providers/fal.js';
import { MockImageProvider, MockTextProvider, MockVideoProvider } from './providers/mock.js';
import { OpenAICompatImageProvider, OpenAICompatTextProvider } from './providers/openaiCompat.js';
import { ProviderRegistry } from './providers/registry.js';
import type { SecretStore } from './secrets/store.js';

export function createProviderRegistry(secrets: SecretStore): ProviderRegistry {
  const mockText = new MockTextProvider();
  const mockImage = new MockImageProvider();
  const mockVideo = new MockVideoProvider();

  const registry = new ProviderRegistry({ text: mockText, image: mockImage, video: mockVideo })
    .registerText(mockText)
    .registerImage(mockImage)
    .registerVideo(mockVideo);

  for (const p of PROVIDER_CATALOG) {
    if (!secrets.has(p.id)) continue;
    const getKey = () => secrets.get(p.id);

    if (p.text?.kind === 'openai-compat') {
      registry.registerText(new OpenAICompatTextProvider(p.id, p.text.baseUrl, getKey, p.models.text ?? []));
    }
    if (p.image?.kind === 'openai-image') {
      registry.registerImage(new OpenAICompatImageProvider(p.id, p.image.baseUrl, getKey, p.models.image ?? []));
    } else if (p.image?.kind === 'fal') {
      registry.registerImage(new FalImageProvider(getKey, p.models.image ?? []));
    }
    if (p.video?.kind === 'fal') {
      registry.registerVideo(new FalVideoProvider(getKey, p.models.video ?? []));
    }
  }

  return registry;
}
