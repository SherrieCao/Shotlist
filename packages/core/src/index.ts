// @shotlist/core — public surface.
//
// The pure brain of Shotlist. No UI, no network, no Node APIs.
// Submodules are added bottom-up per docs/ARCHITECTURE.md §11:
//   ast/ · definitions/ · resolve/ · compile/ · config/ · staleness/ · serialize/

/** Package version marker. */
export const CORE_VERSION = '0.0.0';

// --- AST (§4.1) ---
export type {
  NodeId,
  DocumentMeta,
  DocumentNode,
  BlockNode,
  HeadingLevel,
  HeadingNode,
  ParagraphNode,
  DefinitionBlock,
  Inline,
  TextRun,
  RefInline,
  ShotInline,
  ShotStatus,
  ShotVariant,
  AudioInline,
  AudioKind,
} from './ast/types.js';

export {
  isHeading,
  isParagraph,
  isDefinitionBlock,
  isTextRun,
  isRefInline,
  isShot,
  isAudio,
} from './ast/guards.js';

// --- Definitions (§4.2) ---
export type {
  Sigil,
  MentionKind,
  HashtagKind,
  DefinitionKind,
  DefinitionScope,
  Definition,
  MentionDefinition,
  HashtagDefinition,
  DefinitionRef,
} from './definitions/types.js';

export { DefinitionRegistry } from './definitions/registry.js';
export {
  headingContextAt,
  headingContextForBlock,
  isDefinitionInScope,
  resolveDefinition,
  activeDefinitions,
} from './definitions/scope.js';

// --- Reference resolution (§4.3) ---
export type { ParsedReference, ResolvedReference, ShotLocation } from './resolve/references.js';
export {
  parseReferences,
  resolveReferences,
  locateShot,
  resolveShotReferences,
  referencedDefinitions,
} from './resolve/references.js';
export type { ImageRefOptions, LabeledImageRef } from './resolve/imageRefs.js';
export { selectImageRefs, selectLabeledImageRefs } from './resolve/imageRefs.js';

// --- Pipeline config (§6) ---
export type { StepModelRef, PipelineStep, PipelineConfig } from './config/types.js';
export {
  BUILTIN_DEFAULTS,
  DEFAULT_VARIANT_COUNT,
  DEFAULT_MAX_REFERENCE_IMAGES,
} from './config/types.js';
export { resolveModel, resolvePipelineConfig } from './config/resolveModel.js';

// --- Staleness / outdating (§4.4) ---
export {
  collectShotIds,
  shotFingerprint,
  documentFingerprints,
  diffOutdated,
  dependentShots,
} from './staleness/outdating.js';

// --- Serialization (§4.5) ---
export type { SerializedProject } from './serialize/schema.js';
export { SCHEMA_VERSION, SerializationError, validateDocument } from './serialize/schema.js';
export { serializeProject, parseProject } from './serialize/io.js';

// --- Compilation (§4.3) ---
export type { CompiledPrompt } from './compile/types.js';
export { buildStructuredPrompt, buildDefinitionPrompt, effectiveDefinitions } from './compile/structured.js';
export type {
  TextCompletionInput,
  TextCompletionFn,
  RewriteTarget,
  RewriteInput,
} from './compile/rewrite.js';
export {
  rewritePrompt,
  IMAGE_REWRITER_SYSTEM,
  VIDEO_REWRITER_SYSTEM,
} from './compile/rewrite.js';
export type { CompileOptions } from './compile/pipeline.js';
export { compileShot } from './compile/pipeline.js';
