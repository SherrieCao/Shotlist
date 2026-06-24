/** Typed client for the server's /api surface. Keys never touch the browser. */

import type { DocumentNode } from '@shotlist/core';

export interface ProviderInfo {
  id: string;
  modality: 'text' | 'image' | 'video';
  models: string[];
}

export interface CatalogProvider {
  id: string;
  name: string;
  hosting: boolean;
  models: Partial<Record<'text' | 'image' | 'video', string[]>>;
}

export type SettingsStatus = Record<string, 'set' | 'not set'>;

export interface GenEvent {
  type?: 'status' | 'variant' | 'error' | 'done';
  shotId?: string;
  definitionId?: string;
  status?: string;
  variantId?: string;
  imageUrl?: string;
  videoUrl?: string;
  message?: string;
}

export interface GenerateRequest {
  shotId?: string;
  paragraphId?: string;
  definitionId?: string;
  kind: 'image' | 'video';
  feedback?: string;
  variantMode?: 'add' | 'replace';
  resolution?: string;
  duration?: string;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export const api = {
  fetchProject: () => fetch('/api/project').then(json<DocumentNode>),

  saveProject: (doc: DocumentNode) =>
    fetch('/api/project', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(doc),
    }).then(json<{ ok: true }>),

  fetchProviders: () => fetch('/api/providers').then(json<ProviderInfo[]>),

  fetchCatalog: () => fetch('/api/catalog').then(json<CatalogProvider[]>),

  fetchSettings: () => fetch('/api/settings').then(json<SettingsStatus>),

  setKey: (id: string, value: string) =>
    fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, value }),
    }).then(json<SettingsStatus>),

  /** Start generation and invoke `onEvent` for each SSE event until the stream ends. */
  async generate(req: GenerateRequest, onEvent: (e: GenEvent) => void): Promise<void> {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.body) throw new Error('no response body');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() ?? '';
      for (const chunk of chunks) {
        const dataLine = chunk.split('\n').find((l) => l.startsWith('data: '));
        if (!dataLine) continue;
        const payload = dataLine.slice(6).trim();
        if (!payload) continue;
        try {
          onEvent(JSON.parse(payload) as GenEvent);
        } catch {
          // ignore malformed line
        }
      }
    }
  },
};
