/**
 * A small sample project so the app shows something on first load — a couple of
 * definitions and shots ready to generate against the Mock provider.
 */

import type { DocumentNode } from '@shotlist/core';

export function sampleDocument(): DocumentNode {
  return {
    id: 'doc-welcome',
    pipelineConfig: {},
    definitions: [
      {
        id: 'def-corgi',
        sigil: '@',
        kind: 'character',
        name: 'corgi',
        description: 'a cheerful corgi with golden-brown and white fur, wearing a tiny director cap',
        scope: 'global',
      },
      {
        id: 'def-look',
        sigil: '#',
        kind: 'style',
        name: 'all',
        description: 'warm cinematic lighting, shallow depth of field',
        scope: 'global',
      },
    ],
    children: [
      { type: 'heading', id: 'h-intro', level: 1, text: 'A tiny demo' },
      {
        type: 'paragraph',
        id: 'p-1',
        inlines: [
          { type: 'text', id: 't-1', text: 'Welcome! ' },
          {
            type: 'shot',
            id: 'shot-1',
            promptText: '@corgi trots onto a sunny film set and looks around',
            variants: [{ id: 'shot-1-v0' }],
            activeVariant: 0,
            status: 'idle',
          },
          { type: 'text', id: 't-2', text: ' Then, ' },
          {
            type: 'shot',
            id: 'shot-2',
            promptText: '@corgi sits down and looks directly at the camera, tail wagging',
            variants: [{ id: 'shot-2-v0' }],
            activeVariant: 0,
            status: 'idle',
          },
        ],
      },
    ],
    meta: {
      title: 'Welcome to Shotlist',
      createdAt: '2026-06-23T00:00:00.000Z',
      updatedAt: '2026-06-23T00:00:00.000Z',
    },
  };
}
