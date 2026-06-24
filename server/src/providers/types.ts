/**
 * Provider interfaces (ARCHITECTURE §5).
 *
 * Three modality interfaces the orchestrator depends on. Adapters live in this
 * folder and are registered in ../providers.config.ts. The core only knows the
 * text seam (TextCompletionFn); these richer shapes are server-side.
 */

/** A generated media asset (data URI or URL) plus metadata. */
export interface MediaResult {
  /** A data URI or an http(s) URL to the asset. */
  url: string;
  /** MIME type, e.g. "image/png", "video/mp4". */
  mime: string;
  meta?: Record<string, unknown>;
}

export interface TextRequest {
  model: string;
  system?: string;
  prompt: string;
}

export interface ImageRequest {
  model: string;
  prompt: string;
  /** Reference images (data URIs / URLs), already capped by the core. */
  referenceImages?: readonly string[];
}

export interface VideoRequest {
  model: string;
  prompt: string;
  /** First-frame / conditioning image (image-to-video models). */
  image?: string;
  /** Reference images: the first frame + the shot's definition visuals (reference-to-video models). */
  referenceImages?: readonly string[];
  /** Whether to synthesize audio (provider-dependent). */
  audio?: boolean;
  /** Fidelity, e.g. '720p' (provider-dependent). */
  resolution?: string;
  /** Length in seconds, e.g. '5' (provider-dependent). */
  duration?: string;
}

export interface TextProvider {
  readonly id: string;
  readonly models: readonly string[];
  complete(req: TextRequest): Promise<string>;
}

export interface ImageProvider {
  readonly id: string;
  readonly models: readonly string[];
  readonly maxReferenceImages: number;
  generate(req: ImageRequest): Promise<MediaResult>;
}

export interface VideoProvider {
  readonly id: string;
  readonly models: readonly string[];
  readonly clipSeconds: number;
  readonly supportsAudio: boolean;
  generate(req: VideoRequest): Promise<MediaResult>;
}

export type Modality = 'text' | 'image' | 'video';
