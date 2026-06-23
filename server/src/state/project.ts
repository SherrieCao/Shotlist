/**
 * In-memory project store (single trusted local user, ARCHITECTURE §1 non-goals).
 *
 * Holds the current document. Persistence to disk / multi-project management is
 * a later concern (ARCHITECTURE §12); the document already serializes via the
 * core, so swapping this for a file/DB store is additive.
 */

import type { DocumentNode } from '@shotlist/core';

export class ProjectStore {
  private doc: DocumentNode;

  constructor(initial: DocumentNode) {
    this.doc = initial;
  }

  get(): DocumentNode {
    return this.doc;
  }

  set(doc: DocumentNode): void {
    this.doc = doc;
  }
}
