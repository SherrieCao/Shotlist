import type { ShotStatus } from '@shotlist/core';

export const STATUS_LABEL: Record<ShotStatus, string> = {
  idle: 'Idle',
  'generating-image': 'Generating image…',
  'image-ready': 'Image ready',
  'generating-video': 'Generating video…',
  'video-ready': 'Video ready',
  outdated: 'Outdated',
  error: 'Error',
};
