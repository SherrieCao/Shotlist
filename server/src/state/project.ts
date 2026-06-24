/**
 * In-memory project store with optional disk persistence (single trusted local
 * user, ARCHITECTURE §1). When a path is given, the document is loaded from it
 * on startup and written back on every `set()`, so a server restart no longer
 * loses work. Multi-project management is a later concern (§12).
 */

import type { DocumentNode } from '@shotlist/core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export class ProjectStore {
  private doc: DocumentNode;

  constructor(
    initial: DocumentNode,
    private readonly path?: string,
  ) {
    this.doc = path && existsSync(path) ? this.read(path, initial) : initial;
  }

  get(): DocumentNode {
    return this.doc;
  }

  set(doc: DocumentNode): void {
    this.doc = doc;
    this.write();
  }

  private read(path: string, fallback: DocumentNode): DocumentNode {
    try {
      return JSON.parse(readFileSync(path, 'utf8')) as DocumentNode;
    } catch {
      return fallback;
    }
  }

  private write(): void {
    if (!this.path) return;
    try {
      mkdirSync(dirname(this.path), { recursive: true });
      writeFileSync(this.path, JSON.stringify(this.doc));
    } catch {
      // best-effort persistence; ignore disk errors
    }
  }
}
