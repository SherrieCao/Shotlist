/**
 * Pipeline / model configuration types (ARCHITECTURE §6).
 *
 * Pure type declarations plus the built-in default tier. The precedence
 * resolver (resolveModel.ts) and override merging arrive in a later phase;
 * here we only define the shapes and the lowest-precedence defaults.
 */

/** A concrete model selection: which provider, which model id. */
export interface StepModelRef {
  providerId: string;
  model: string;
}

/**
 * The five configurable pipeline steps. `rewrite` is split into image vs. video
 * so the two prompt-rewriters can use different models.
 */
export type PipelineStep =
  | 'agent'
  | 'rewrite-image'
  | 'rewrite-video'
  | 'image'
  | 'image-edit'
  | 'video';

/**
 * Model assignments for some or all pipeline steps. Applied at three tiers
 * (per-shot override > heading-scoped > document); any unset step falls through
 * to the next tier and ultimately to {@link BUILTIN_DEFAULTS}.
 */
export interface PipelineConfig {
  agent?: StepModelRef;
  rewriteImage?: StepModelRef;
  rewriteVideo?: StepModelRef;
  /** Text-to-image: generating a frame with no reference image. */
  image?: StepModelRef;
  /** Image-to-image: generating a frame when a reference image is provided. */
  imageEdit?: StepModelRef;
  video?: StepModelRef;
}

/**
 * Built-in default models — the lowest-precedence tier, every step assigned.
 * Matches the paper's defaults (verified against the PDF §9.3): Gemini 2.5
 * Flash for all text steps, Flux Kontext Pro for images, Veo 3 Fast for video.
 */
export const BUILTIN_DEFAULTS: Required<PipelineConfig> = {
  agent: { providerId: 'gemini', model: 'gemini-2.5-flash' },
  rewriteImage: { providerId: 'gemini', model: 'gemini-2.5-flash' },
  rewriteVideo: { providerId: 'gemini', model: 'gemini-2.5-flash' },
  image: { providerId: 'flux', model: 'flux-1.1-pro' },
  imageEdit: { providerId: 'flux', model: 'flux-kontext-pro' },
  video: { providerId: 'veo', model: 'veo-3-fast' },
};

/**
 * Number of variants generated per shot. The paper fixes this at 3; we keep it
 * configurable and default to 3 (decision recorded against ARCHITECTURE §12).
 */
export const DEFAULT_VARIANT_COUNT = 3;

/**
 * Maximum reference images passed to the image model when compiling a shot.
 * Matches Flux Kontext's limit of 4 (ARCHITECTURE §4.3); overridable per model.
 */
export const DEFAULT_MAX_REFERENCE_IMAGES = 4;
