/**
 * Provider registration (ARCHITECTURE §5) — the one place developers wire up
 * adapters. The keyless Mock is always registered and used as the fallback.
 *
 * To add a real provider: implement the relevant interface in ./providers/ and
 * register it here (guarded by its key being present). It then resolves
 * automatically wherever the pipeline config names its id.
 */

import { MockImageProvider, MockTextProvider, MockVideoProvider } from './providers/mock.js';
import { ProviderRegistry } from './providers/registry.js';

export function createProviderRegistry(): ProviderRegistry {
  const mockText = new MockTextProvider();
  const mockImage = new MockImageProvider();
  const mockVideo = new MockVideoProvider();

  const registry = new ProviderRegistry({ text: mockText, image: mockImage, video: mockVideo })
    .registerText(mockText)
    .registerImage(mockImage)
    .registerVideo(mockVideo);

  // Real adapters register here when their key is configured, e.g.:
  //   if (secrets.has('flux')) registry.registerImage(new FluxProvider(secrets.get('flux')));
  // Until then, the default config's gemini/flux/veo ids fall back to Mock.

  return registry;
}
