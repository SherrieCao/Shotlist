/**
 * Server entry point (ARCHITECTURE §2, §8).
 *
 * Binds HOST/PORT (default 127.0.0.1 — the safe local-only default; set
 * HOST=0.0.0.0 to expose on a trusted LAN). Runs keyless out of the box.
 */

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

const secrets = new SecretStore();
const app = buildApp({
  store: new ProjectStore(sampleDocument()),
  registry: createProviderRegistry(secrets),
  secrets,
});

app.listen(port, host, () => {
  console.log(`Shotlist server listening on http://${host}:${port}`);
});
