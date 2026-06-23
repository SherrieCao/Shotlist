/** App state. The document is the source of truth (shotlist-design rule 3). */

import type {
  Definition,
  DocumentNode,
  HeadingNode,
  Inline,
  ParagraphNode,
  ShotInline,
  ShotStatus,
} from '@shotlist/core';
import { create } from 'zustand';
import { api, type GenEvent, type ProviderInfo, type SettingsStatus } from './api';

type Panel = 'definitions' | 'settings';

interface AppState {
  doc: DocumentNode | null;
  providers: ProviderInfo[];
  settings: SettingsStatus;
  busy: Record<string, boolean>;
  panel: Panel;
  loaded: boolean;

  load: () => Promise<void>;
  setPanel: (p: Panel) => void;

  setShotPrompt: (shotId: string, text: string) => void;
  setHeadingText: (blockId: string, text: string) => void;
  setTextRun: (blockId: string, inlineId: string, text: string) => void;

  insertShotAfter: (blockId: string) => void;
  insertHeadingAfter: (blockId: string) => void;

  addDefinition: () => void;
  updateDefinition: (id: string, patch: Partial<Definition>) => void;
  removeDefinition: (id: string) => void;

  generateShot: (shotId: string, kind: 'image' | 'video') => Promise<void>;
  generateParagraph: (paragraphId: string, kind: 'image' | 'video') => Promise<void>;
  generateAll: (kind: 'image' | 'video') => Promise<void>;

  setKey: (id: string, value: string) => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function clone(doc: DocumentNode): DocumentNode {
  return structuredClone(doc);
}

/** Find a shot by id within a (mutable) document. */
function findShot(doc: DocumentNode, shotId: string): ShotInline | undefined {
  for (const block of doc.children) {
    if (block.type !== 'paragraph') continue;
    for (const inline of block.inlines) {
      if (inline.type === 'shot' && inline.id === shotId) return inline;
    }
  }
  return undefined;
}

export const useStore = create<AppState>()((set, get) => {
  /** Apply a mutation to a cloned doc, set it, and (optionally) debounce-save. */
  function mutate(fn: (doc: DocumentNode) => void, save = true): void {
    const current = get().doc;
    if (!current) return;
    const next = clone(current);
    fn(next);
    set({ doc: next });
    if (save) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        void api.saveProject(get().doc!).catch(() => undefined);
      }, 600);
    }
  }

  function applyEvent(e: GenEvent): void {
    if (!e.shotId) return;
    mutate((doc) => {
      const shot = findShot(doc, e.shotId!);
      if (!shot) return;
      if (e.type === 'status' && e.status) shot.status = e.status as ShotStatus;
      if (e.type === 'variant') {
        const variant = shot.variants[shot.activeVariant];
        if (variant) {
          if (e.imageUrl) variant.imageUrl = e.imageUrl;
          if (e.videoUrl) variant.videoUrl = e.videoUrl;
        }
      }
    }, false);
  }

  async function runGeneration(req: { shotId?: string; paragraphId?: string; kind: 'image' | 'video' }, busyKey: string) {
    set((s) => ({ busy: { ...s.busy, [busyKey]: true } }));
    try {
      await api.generate(req, applyEvent);
    } finally {
      set((s) => ({ busy: { ...s.busy, [busyKey]: false } }));
      void api.saveProject(get().doc!).catch(() => undefined);
    }
  }

  return {
    doc: null,
    providers: [],
    settings: {},
    busy: {},
    panel: 'definitions',
    loaded: false,

    async load() {
      const [doc, providers, settings] = await Promise.all([
        api.fetchProject(),
        api.fetchProviders().catch(() => []),
        api.fetchSettings().catch(() => ({})),
      ]);
      set({ doc, providers, settings, loaded: true });
    },

    setPanel: (panel) => set({ panel }),

    setShotPrompt: (shotId, text) =>
      mutate((doc) => {
        const shot = findShot(doc, shotId);
        if (shot && shot.promptText !== text) {
          shot.promptText = text;
          if (shot.status === 'image-ready' || shot.status === 'video-ready') shot.status = 'outdated';
        }
      }),

    setHeadingText: (blockId, text) =>
      mutate((doc) => {
        const block = doc.children.find((b) => b.id === blockId);
        if (block?.type === 'heading') block.text = text;
      }),

    setTextRun: (blockId, inlineId, text) =>
      mutate((doc) => {
        const block = doc.children.find((b) => b.id === blockId);
        if (block?.type !== 'paragraph') return;
        const run = block.inlines.find((i) => i.id === inlineId);
        if (run?.type === 'text') run.text = text;
      }),

    insertShotAfter: (blockId) =>
      mutate((doc) => {
        const index = doc.children.findIndex((b) => b.id === blockId);
        const shot: ShotInline = {
          type: 'shot',
          id: newId('shot'),
          promptText: 'describe the shot…',
          variants: [{ id: newId('var') }],
          activeVariant: 0,
          status: 'idle',
        };
        const para: ParagraphNode = { type: 'paragraph', id: newId('p'), inlines: [shot as Inline] };
        doc.children.splice(index + 1, 0, para);
      }),

    insertHeadingAfter: (blockId) =>
      mutate((doc) => {
        const index = doc.children.findIndex((b) => b.id === blockId);
        const heading: HeadingNode = { type: 'heading', id: newId('h'), level: 2, text: 'New section' };
        doc.children.splice(index + 1, 0, heading);
      }),

    addDefinition: () =>
      mutate((doc) => {
        const def: Definition = {
          id: newId('def'),
          sigil: '@',
          kind: 'character',
          name: 'newName',
          description: 'description…',
          scope: 'global',
        };
        doc.definitions.push(def);
      }),

    updateDefinition: (id, patch) =>
      mutate((doc) => {
        const idx = doc.definitions.findIndex((d) => d.id === id);
        if (idx >= 0) doc.definitions[idx] = { ...doc.definitions[idx], ...patch } as Definition;
      }),

    removeDefinition: (id) =>
      mutate((doc) => {
        doc.definitions = doc.definitions.filter((d) => d.id !== id);
      }),

    generateShot: (shotId, kind) => runGeneration({ shotId, kind }, shotId),
    generateParagraph: (paragraphId, kind) => runGeneration({ paragraphId, kind }, paragraphId),

    async generateAll(kind) {
      const doc = get().doc;
      if (!doc) return;
      for (const block of doc.children) {
        if (block.type === 'paragraph' && block.inlines.some((i) => i.type === 'shot')) {
          await get().generateParagraph(block.id, kind);
        }
      }
    },

    async setKey(id, value) {
      const settings = await api.setKey(id, value);
      set({ settings });
    },
  };
});
