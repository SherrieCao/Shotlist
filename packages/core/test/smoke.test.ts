import { describe, expect, it } from 'vitest';
import { CORE_VERSION } from '../src/index.js';

describe('@shotlist/core', () => {
  it('exposes a public surface', () => {
    expect(CORE_VERSION).toBe('0.0.0');
  });
});
