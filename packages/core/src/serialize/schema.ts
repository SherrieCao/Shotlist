/**
 * Project schema + validation (ARCHITECTURE §4.5).
 *
 * The whole document serializes to a single JSON envelope — the export/import
 * format and the contract the agent edit-API operates against. The core has no
 * runtime deps, so validation is a small hand-rolled structural validator
 * rather than a schema library. It throws {@link SerializationError} on the
 * first problem, with a path to it.
 */

import type { AudioKind, BlockNode, DocumentNode, Inline, ShotStatus, ShotVariant } from '../ast/types.js';
import type { Definition, DefinitionScope, Sigil } from '../definitions/types.js';
import type { PipelineConfig, StepModelRef } from '../config/types.js';

/** Current on-disk schema version. */
export const SCHEMA_VERSION = 1;

/** The serialized envelope. */
export interface SerializedProject {
  schemaVersion: number;
  document: DocumentNode;
}

/** Thrown when a value does not match the project schema. */
export class SerializationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SerializationError';
  }
}

// --- primitive validators -------------------------------------------------

function fail(path: string, msg: string): never {
  throw new SerializationError(`${path}: ${msg}`);
}

function asObject(v: unknown, path: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(path, 'expected an object');
  return v as Record<string, unknown>;
}

function asArray(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path, 'expected an array');
  return v;
}

function asString(v: unknown, path: string): string {
  if (typeof v !== 'string') fail(path, 'expected a string');
  return v;
}

function asNumber(v: unknown, path: string): number {
  if (typeof v !== 'number' || Number.isNaN(v)) fail(path, 'expected a number');
  return v;
}

function optString(v: unknown, path: string): string | undefined {
  return v === undefined ? undefined : asString(v, path);
}

function oneOf<T extends string>(v: unknown, path: string, allowed: readonly T[]): T {
  const s = asString(v, path);
  if (!allowed.includes(s as T)) fail(path, `expected one of ${allowed.join(' | ')}`);
  return s as T;
}

// --- domain validators ----------------------------------------------------

const MENTION_KINDS = ['character', 'scene', 'ingredient', 'frame'] as const;
const HASHTAG_KINDS = ['style', 'camera', 'composition', 'ambience'] as const;
const SCOPES = ['global', 'heading', 'local'] as const satisfies readonly DefinitionScope[];
const STATUSES = [
  'idle',
  'generating-image',
  'image-ready',
  'generating-video',
  'video-ready',
  'outdated',
  'error',
] as const satisfies readonly ShotStatus[];
const AUDIO_KINDS = ['speech', 'music', 'sfx'] as const satisfies readonly AudioKind[];
const STEP_KEYS = ['agent', 'rewriteImage', 'rewriteVideo', 'image', 'imageEdit', 'video'] as const;

function validateStepModelRef(v: unknown, path: string): StepModelRef {
  const o = asObject(v, path);
  return { providerId: asString(o.providerId, `${path}.providerId`), model: asString(o.model, `${path}.model`) };
}

function validatePipelineConfig(v: unknown, path: string): PipelineConfig {
  const o = asObject(v, path);
  const config: PipelineConfig = {};
  for (const key of STEP_KEYS) {
    if (o[key] !== undefined) config[key] = validateStepModelRef(o[key], `${path}.${key}`);
  }
  return config;
}

function validateVariant(v: unknown, path: string): ShotVariant {
  const o = asObject(v, path);
  const variant: ShotVariant = { id: asString(o.id, `${path}.id`) };
  const imageUrl = optString(o.imageUrl, `${path}.imageUrl`);
  const videoUrl = optString(o.videoUrl, `${path}.videoUrl`);
  if (imageUrl !== undefined) variant.imageUrl = imageUrl;
  if (videoUrl !== undefined) variant.videoUrl = videoUrl;
  if (o.usedPrompt !== undefined) {
    const u = asObject(o.usedPrompt, `${path}.usedPrompt`);
    variant.usedPrompt = {
      user: asString(u.user, `${path}.usedPrompt.user`),
      structured: asString(u.structured, `${path}.usedPrompt.structured`),
      imageRefs: asArray(u.imageRefs, `${path}.usedPrompt.imageRefs`).map((x, i) =>
        asString(x, `${path}.usedPrompt.imageRefs[${i}]`),
      ),
      ...(u.rewritten !== undefined ? { rewritten: asString(u.rewritten, `${path}.usedPrompt.rewritten`) } : {}),
    };
  }
  return variant;
}

function validateDefinition(v: unknown, path: string): Definition {
  const o = asObject(v, path);
  const sigil = oneOf<Sigil>(o.sigil, `${path}.sigil`, ['@', '#']);
  const scope = oneOf<DefinitionScope>(o.scope, `${path}.scope`, SCOPES);
  if (scope === 'heading' && o.scopeHeadingId === undefined) {
    fail(`${path}.scopeHeadingId`, 'required when scope is "heading"');
  }
  const base = {
    id: asString(o.id, `${path}.id`),
    name: asString(o.name, `${path}.name`),
    description: asString(o.description, `${path}.description`),
    scope,
    ...(o.scopeHeadingId !== undefined
      ? { scopeHeadingId: asString(o.scopeHeadingId, `${path}.scopeHeadingId`) }
      : {}),
    ...(o.visual !== undefined
      ? { visual: asArray(o.visual, `${path}.visual`).map((x, i) => validateVariant(x, `${path}.visual[${i}]`)) }
      : {}),
  };
  return sigil === '@'
    ? { ...base, sigil, kind: oneOf(o.kind, `${path}.kind`, MENTION_KINDS) }
    : { ...base, sigil, kind: oneOf(o.kind, `${path}.kind`, HASHTAG_KINDS) };
}

function validateInline(v: unknown, path: string): Inline {
  const o = asObject(v, path);
  const type = oneOf(o.type, `${path}.type`, ['text', 'ref', 'shot', 'audio'] as const);
  const id = asString(o.id, `${path}.id`);
  switch (type) {
    case 'text':
      return { type, id, text: asString(o.text, `${path}.text`) };
    case 'ref':
      return { type, id, sigil: oneOf<Sigil>(o.sigil, `${path}.sigil`, ['@', '#']), name: asString(o.name, `${path}.name`) };
    case 'audio':
      return {
        type,
        id,
        audioKind: oneOf(o.audioKind, `${path}.audioKind`, AUDIO_KINDS),
        description: asString(o.description, `${path}.description`),
      };
    case 'shot': {
      const variants = asArray(o.variants, `${path}.variants`).map((x, i) =>
        validateVariant(x, `${path}.variants[${i}]`),
      );
      if (variants.length === 0) fail(`${path}.variants`, 'expected at least one variant');
      const activeVariant = asNumber(o.activeVariant, `${path}.activeVariant`);
      if (activeVariant < 0 || activeVariant >= variants.length) {
        fail(`${path}.activeVariant`, `out of range for ${variants.length} variant(s)`);
      }
      return {
        type,
        id,
        promptText: asString(o.promptText, `${path}.promptText`),
        variants,
        activeVariant,
        status: oneOf(o.status, `${path}.status`, STATUSES),
        ...(o.modelOverride !== undefined
          ? { modelOverride: validatePipelineConfig(o.modelOverride, `${path}.modelOverride`) }
          : {}),
      };
    }
  }
}

function validateBlock(v: unknown, path: string): BlockNode {
  const o = asObject(v, path);
  const type = oneOf(o.type, `${path}.type`, ['heading', 'paragraph', 'definition'] as const);
  const id = asString(o.id, `${path}.id`);
  if (type === 'definition') {
    return { type, id, definitionId: asString(o.definitionId, `${path}.definitionId`) };
  }
  if (type === 'heading') {
    const level = asNumber(o.level, `${path}.level`);
    if (level !== 1 && level !== 2 && level !== 3) fail(`${path}.level`, 'expected 1, 2, or 3');
    return {
      type,
      id,
      level,
      text: asString(o.text, `${path}.text`),
      ...(o.scopedDefs !== undefined
        ? { scopedDefs: asArray(o.scopedDefs, `${path}.scopedDefs`).map((x, i) => asString(x, `${path}.scopedDefs[${i}]`)) }
        : {}),
      ...(o.pipelineConfig !== undefined
        ? { pipelineConfig: validatePipelineConfig(o.pipelineConfig, `${path}.pipelineConfig`) }
        : {}),
    };
  }
  return {
    type,
    id,
    inlines: asArray(o.inlines, `${path}.inlines`).map((x, i) => validateInline(x, `${path}.inlines[${i}]`)),
  };
}

/** Validate an unknown value as a {@link DocumentNode}, throwing on mismatch. */
export function validateDocument(v: unknown, path = 'document'): DocumentNode {
  const o = asObject(v, path);
  const meta = asObject(o.meta, `${path}.meta`);
  return {
    id: asString(o.id, `${path}.id`),
    pipelineConfig: validatePipelineConfig(o.pipelineConfig, `${path}.pipelineConfig`),
    definitions: asArray(o.definitions, `${path}.definitions`).map((x, i) =>
      validateDefinition(x, `${path}.definitions[${i}]`),
    ),
    children: asArray(o.children, `${path}.children`).map((x, i) => validateBlock(x, `${path}.children[${i}]`)),
    meta: {
      createdAt: asString(meta.createdAt, `${path}.meta.createdAt`),
      updatedAt: asString(meta.updatedAt, `${path}.meta.updatedAt`),
      ...(meta.title !== undefined ? { title: asString(meta.title, `${path}.meta.title`) } : {}),
    },
  };
}
