/**
 * Express app assembly (ARCHITECTURE §2). Split from index.ts so tests can build
 * an app without binding a port.
 *
 * Routes (all under /api):
 *   GET/PUT  /project    the document (PUT validates via the core schema)
 *   GET/PUT  /config     document-level pipeline config
 *   GET      /providers  registered providers + models (for the model picker)
 *   GET/PUT  /settings    key status (masked) / set a key (write-only)
 *   POST     /generate   start generation, stream progress as SSE
 *   GET      /export/json download the project JSON
 */

import { serializeProject, validateDocument } from '@shotlist/core';
import cors from 'cors';
import express from 'express';
import { streamSse } from './http/sse.js';
import { runGeneration, type GenKind } from './orchestrator/generate.js';
import { PROVIDER_CATALOG } from './providers/catalog.js';
import type { ProviderRegistry } from './providers/registry.js';
import { createProviderRegistry } from './providers.config.js';
import type { SecretStore } from './secrets/store.js';
import type { ProjectStore } from './state/project.js';

export interface AppContext {
  store: ProjectStore;
  registry: ProviderRegistry;
  secrets: SecretStore;
}

export function buildApp(ctx: AppContext): express.Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '25mb' }));

  const api = express.Router();

  api.get('/project', (_req, res) => {
    res.json(ctx.store.get());
  });

  api.put('/project', (req, res) => {
    try {
      const doc = validateDocument(req.body);
      doc.meta.updatedAt = new Date().toISOString();
      ctx.store.set(doc);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  api.get('/config', (_req, res) => {
    res.json(ctx.store.get().pipelineConfig);
  });

  api.put('/config', (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'pipelineConfig must be an object' });
      return;
    }
    ctx.store.set({ ...ctx.store.get(), pipelineConfig: req.body });
    res.json({ ok: true });
  });

  api.get('/providers', (_req, res) => {
    res.json(ctx.registry.list());
  });

  // The provider catalog (companies + hosting services) for the settings UI.
  api.get('/catalog', (_req, res) => {
    res.json(PROVIDER_CATALOG.map((p) => ({ id: p.id, name: p.name, hosting: p.hosting, models: p.models })));
  });

  api.get('/settings', (_req, res) => {
    res.json(ctx.secrets.status());
  });

  api.put('/settings', (req, res) => {
    const { id, value } = (req.body ?? {}) as { id?: unknown; value?: unknown };
    if (typeof id !== 'string' || typeof value !== 'string') {
      res.status(400).json({ error: 'expected { id, value }' });
      return;
    }
    try {
      ctx.secrets.set(id, value);
      // Newly-keyed providers come online: rebuild the registry.
      ctx.registry = createProviderRegistry(ctx.secrets);
      res.json(ctx.secrets.status());
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  api.post('/generate', async (req, res) => {
    const body = (req.body ?? {}) as {
      shotId?: string;
      paragraphId?: string;
      definitionId?: string;
      kind?: string;
      feedback?: string;
      variantMode?: 'add' | 'replace';
      resolution?: string;
      duration?: string;
    };
    const kind: GenKind = body.kind === 'video' ? 'video' : 'image';
    await streamSse(
      res,
      runGeneration(ctx.store, ctx.registry, {
        shotId: body.shotId,
        paragraphId: body.paragraphId,
        definitionId: body.definitionId,
        kind,
        feedback: typeof body.feedback === 'string' ? body.feedback : undefined,
        variantMode: body.variantMode === 'add' ? 'add' : undefined,
        resolution: typeof body.resolution === 'string' ? body.resolution : undefined,
        duration: typeof body.duration === 'string' ? body.duration : undefined,
      }),
    );
  });

  api.get('/export/json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="shotlist-project.json"');
    res.send(serializeProject(ctx.store.get()));
  });

  app.use('/api', api);
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  return app;
}
