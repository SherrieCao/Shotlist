/** App state. The document is the source of truth (shotlist-design rule 3). */

import type {
  Definition,
  DocumentNode,
  HashtagKind,
  MentionKind,
  ShotInline,
  ShotStatus,
} from '@shotlist/core';
import { create } from 'zustand';
import { api, type GenEvent, type ProviderInfo, type SettingsStatus } from './api';
import { tiptapToCore, type PMDoc } from './editor/convert';

interface AppState {
  doc: DocumentNode | null;
  providers: ProviderInfo[];
  settings: SettingsStatus;
  busy: Record<string, boolean>;
  loaded: boolean;

  load: () => Promise<void>;

  /** Sync the document from the editor's ProseMirror JSON (structure + promptText). */
  syncFromEditor: (pm: PMDoc) => void;

  addDefinition: () => void;
  addDefinitionOfKind: (sigil: '@' | '#', kind: MentionKind | HashtagKind) => string;
  updateDefinition: (id: string, patch: Partial<Definition>) => void;
  removeDefinition: (id: string) => void;

  generateShot: (shotId: string, kind: 'image' | 'video') => Promise<void>;
  generateParagraph: (paragraphId: string, kind: 'image' | 'video') => Promise<void>;
  generateAll: (kind: 'image' | 'video') => Promise<void>;

  setKey: (id: string, value: string) => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

/** Find a shot by id in a document. */
export function findShotInDoc(doc: DocumentNode | null, shotId: string): ShotInline | undefined {
  if (!doc) return undefined;
  for (const block of doc.children) {
    if (block.type !== 'paragraph') continue;
    for (const inline of block.inlines) {
      if (inline.type === 'shot' && inline.id === shotId) return inline;
    }
  }
  return undefined;
}

export const useStore = create<AppState>()((set, get) => {
  function setDoc(next: DocumentNode, save = true): void {
    set({ doc: next });
    if (save) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        void api.saveProject(get().doc!).catch(() => undefined);
      }, 600);
    }
  }

  /** Clone-mutate-set (used by definition edits + generation events). */
  function mutate(fn: (doc: DocumentNode) => void, save = true): void {
    const current = get().doc;
    if (!current) return;
    const next = structuredClone(current);
    fn(next);
    setDoc(next, save);
  }

  function applyEvent(e: GenEvent): void {
    if (!e.shotId) return;
    mutate((doc) => {
      const shot = findShotInDoc(doc, e.shotId!);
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

  async function runGeneration(
    req: { shotId?: string; paragraphId?: string; kind: 'image' | 'video' },
    busyKey: string,
  ): Promise<void> {
    // Make sure the server has the current document before generating.
    await api.saveProject(get().doc!).catch(() => undefined);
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
    loaded: false,

    async load() {
      const [doc, providers, settings] = await Promise.all([
        api.fetchProject(),
        api.fetchProviders().catch(() => []),
        api.fetchSettings().catch(() => ({})),
      ]);
      set({ doc, providers, settings, loaded: true });
    },

    syncFromEditor: (pm) => {
      const current = get().doc;
      if (!current) return;
      setDoc(tiptapToCore(pm, current));
    },

    addDefinition: () => get().addDefinitionOfKind('@', 'character'),

    addDefinitionOfKind: (sigil, kind) => {
      const name = `new_${kind}`;
      mutate((doc) => {
        const def: Definition = {
          id: `def-${crypto.randomUUID().slice(0, 8)}`,
          sigil,
          kind,
          name,
          description: 'description…',
          scope: 'global',
        } as Definition;
        doc.definitions.push(def);
      });
      return name;
    },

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
