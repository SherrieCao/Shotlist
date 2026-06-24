/**
 * Server entry point (ARCHITECTURE §2, §8).
 *
 * Binds HOST/PORT (default 127.0.0.1 — the safe local-only default; set
 * HOST=0.0.0.0 to expose on a trusted LAN). Runs keyless out of the box.
 */

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { loadDotenv } from './env.js';
import { createProviderRegistry } from './providers.config.js';
import { SecretStore } from './secrets/store.js';
import { ProjectStore } from './state/project.js';
import { sampleDocument } from './state/sample.js';

// Load a root .env into process.env before reading any keys/host/port.
loadDotenv();

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 5174);

// Persist the project under outputs/ (gitignored) so restarts keep the document.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const projectPath = resolve(root, 'outputs/project.json');

const secrets = new SecretStore();
const app = buildApp({
  store: new ProjectStore(sampleDocument(), projectPath),
  registry: createProviderRegistry(secrets),
  secrets,
});

app.listen(port, host, () => {
  console.log(`Shotlist server listening on http://${host}:${port}`);
});
