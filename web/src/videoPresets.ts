/** Common video-model presets (fidelity + length). Free choice is still allowed. */
const VIDEO_PRESETS: { match: string; resolutions: string[]; durations: string[] }[] = [
  { match: 'seedance', resolutions: ['480p', '720p'], durations: ['4', '5', '6', '8', '10', '12', '15'] },
  { match: 'kling', resolutions: ['720p', '1080p'], durations: ['5', '10'] },
  { match: 'veo', resolutions: ['720p', '1080p'], durations: ['4', '6', '8'] },
  { match: 'hailuo', resolutions: ['512p', '768p'], durations: ['6', '10'] },
  { match: 'wan', resolutions: ['480p', '720p'], durations: ['5'] },
];
const GENERIC_VIDEO_PRESET = { resolutions: ['480p', '720p', '1080p'], durations: ['4', '5', '8', '10'] };

export function videoPreset(model: string): { resolutions: string[]; durations: string[] } {
  const m = model.toLowerCase();
  return VIDEO_PRESETS.find((p) => m.includes(p.match)) ?? GENERIC_VIDEO_PRESET;
}
