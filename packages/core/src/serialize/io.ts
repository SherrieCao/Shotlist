/**
 * Project (de)serialization (ARCHITECTURE §4.5).
 *
 * String ⇄ document, wrapped in a versioned envelope. Parsing validates the
 * structure via schema.ts and accepts either the envelope or a bare document
 * (forgiving on import).
 */

import type { DocumentNode } from '../ast/types.js';
import { SCHEMA_VERSION, SerializationError, validateDocument, type SerializedProject } from './schema.js';

/** Serialize a document to a JSON string (pretty-printed by default). */
export function serializeProject(doc: DocumentNode, opts: { pretty?: boolean } = {}): string {
  const envelope: SerializedProject = { schemaVersion: SCHEMA_VERSION, document: doc };
  return JSON.stringify(envelope, null, opts.pretty === false ? undefined : 2);
}

/** Parse + validate a project from a JSON string or an already-parsed value. */
export function parseProject(input: string | unknown): DocumentNode {
  let value: unknown = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch (err) {
      throw new SerializationError(`invalid JSON: ${(err as Error).message}`);
    }
  }

  // Accept either the envelope { schemaVersion, document } or a bare document.
  if (
    typeof value === 'object' &&
    value !== null &&
    'document' in value &&
    'schemaVersion' in value
  ) {
    const env = value as { schemaVersion: unknown; document: unknown };
    if (env.schemaVersion !== SCHEMA_VERSION) {
      throw new SerializationError(
        `unsupported schemaVersion: expected ${SCHEMA_VERSION}, got ${String(env.schemaVersion)}`,
      );
    }
    return validateDocument(env.document);
  }
  return validateDocument(value);
}
