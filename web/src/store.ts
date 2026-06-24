/** App state. The document is the source of truth (shotlist-design rule 3). */

import type { DocumentNode, PipelineConfig, ShotInline, ShotStatus, StepModelRef } from '@shotlist/core';
import { create } from 'zustand';
import { api, type CatalogProvider, type GenEvent, type ProviderInfo, type SettingsStatus } from './api';
import { tiptapToCore, type PMDoc } from './editor/convert';

export interface AgentMessage {
  role: 'user' | 'assistant';
  text: string;
}

const AGENT_GREETING: AgentMessage = {
  role: 'assistant',
  text: "Hi! I'm the Shotlist agent. Tell me what to create or change and I'll help shape the document. (Heads up: I'm a UI shell for now — actual edits land in a later phase via the JSON edit API.)",
};

interface AppState {
  doc: DocumentNode | null;
  providers: ProviderInfo[];
  catalog: CatalogProvider[];
  settings: SettingsStatus;
  busy: Record<string, boolean>;
  loaded: boolean;
  settingsOpen: boolean;
  playerOpen: boolean;
  showCost: boolean;
  videoResolution: string;
  videoDuration: string;

  load: () => Promise<void>;

  /** Sync the document from the editor's ProseMirror JSON (structure + promptText). */
  syncFromEditor: (pm: PMDoc) => void;

  generateShot: (shotId: string, kind: 'image' | 'video') => Promise<void>;
  generateVideo: (shotId: string, opts?: { resolution?: string; duration?: string }) => Promise<void>;
  regenerateShot: (shotId: string, kind: 'image' | 'video', feedback?: string) => Promise<void>;
  setActiveVariant: (shotId: string, index: number) => void;
  setShotMedia: (shotId: string, dataUri: string, kind: 'image' | 'video') => void;
  setDefinitionVisual: (definitionId: string, dataUri: string) => void;
  generateParagraph: (paragraphId: string, kind: 'image' | 'video') => Promise<void>;
  generateDefinition: (definitionId: string, feedback?: string) => Promise<void>;
  generateAll: (kind: 'image' | 'video') => Promise<void>;

  setKey: (id: string, value: string) => Promise<void>;
  toggleSettings: () => void;
  togglePlayer: () => void;
  toggleCost: () => void;
  setVideoResolution: (r: string) => void;
  setVideoDuration: (d: string) => void;
  setStepModel: (key: keyof PipelineConfig, ref: StepModelRef | undefined) => void;
  newProject: () => void;
  importProject: (doc: DocumentNode) => void;

  agentOpen: boolean;
  agentMessages: AgentMessage[];
  toggleAgent: () => void;
  sendAgentMessage: (text: string) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function lsGet(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function lsSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore (private mode, etc.)
  }
}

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
    if (e.definitionId) {
      if (e.type === 'variant' && e.imageUrl) {
        mutate((doc) => {
          const def = doc.definitions.find((d) => d.id === e.definitionId);
          if (def) def.visual = [{ id: `${e.definitionId}-v0`, imageUrl: e.imageUrl }];
        }, false);
      }
      return;
    }
    if (!e.shotId) return;
    mutate((doc) => {
      const shot = findShotInDoc(doc, e.shotId!);
      if (!shot) return;
      if (e.type === 'status' && e.status) shot.status = e.status as ShotStatus;
      if (e.type === 'variant') {
        // Resolve the variant by id (the server may have appended a new one).
        let variant = e.variantId ? shot.variants.find((v) => v.id === e.variantId) : shot.variants[shot.activeVariant];
        if (!variant && e.variantId) {
          variant = { id: e.variantId };
          shot.variants.push(variant);
        }
        if (variant) {
          if (e.imageUrl) variant.imageUrl = e.imageUrl;
          if (e.videoUrl) variant.videoUrl = e.videoUrl;
          shot.activeVariant = shot.variants.indexOf(variant);
        }
      }
    }, false);
  }

  async function runGeneration(
    req: {
      shotId?: string;
      paragraphId?: string;
      definitionId?: string;
      feedback?: string;
      variantMode?: 'add' | 'replace';
      resolution?: string;
      duration?: string;
      kind: 'image' | 'video';
    },
    busyKey: string,
  ): Promise<void> {
    // Make sure the server has the current document before generating.
    await api.saveProject(get().doc!).catch(() => undefined);
    set((s) => ({ busy: { ...s.busy, [busyKey]: true } }));
    try {
      // Use the request's explicit fidelity/length if given, else the saved default.
      const videoOpts =
        req.kind === 'video'
          ? { resolution: req.resolution ?? get().videoResolution, duration: req.duration ?? get().videoDuration }
          : {};
      await api.generate({ ...req, ...videoOpts }, applyEvent);
    } finally {
      set((s) => ({ busy: { ...s.busy, [busyKey]: false } }));
      void api.saveProject(get().doc!).catch(() => undefined);
    }
  }

  return {
    doc: null,
    providers: [],
    catalog: [],
    settings: {},
    busy: {},
    loaded: false,
    settingsOpen: false,
    playerOpen: false,
    showCost: false,
    videoResolution: lsGet('sl.videoResolution', '720p'),
    videoDuration: lsGet('sl.videoDuration', '5'),
    agentOpen: true,
    agentMessages: [AGENT_GREETING],

    async load() {
      const [doc, providers, catalog, settings] = await Promise.all([
        api.fetchProject(),
        api.fetchProviders().catch(() => []),
        api.fetchCatalog().catch(() => []),
        api.fetchSettings().catch(() => ({})),
      ]);
      set({ doc, providers, catalog, settings, loaded: true });
    },

    syncFromEditor: (pm) => {
      const current = get().doc;
      if (!current) return;
      setDoc(tiptapToCore(pm, current));
    },

    generateShot: (shotId, kind) => runGeneration({ shotId, kind }, shotId),
    generateVideo: (shotId, opts) =>
      runGeneration({ shotId, kind: 'video', resolution: opts?.resolution, duration: opts?.duration }, shotId),
    regenerateShot: (shotId, kind, feedback) =>
      runGeneration({ shotId, kind, feedback, variantMode: 'add' }, shotId),
    setActiveVariant: (shotId, index) =>
      mutate((doc) => {
        const shot = findShotInDoc(doc, shotId);
        if (shot && index >= 0 && index < shot.variants.length) shot.activeVariant = index;
      }),

    setShotMedia: (shotId, dataUri, kind) =>
      mutate((doc) => {
        const shot = findShotInDoc(doc, shotId);
        if (!shot) return;
        let v = shot.variants[shot.activeVariant];
        if (!v) {
          v = { id: `${shotId}-v0` };
          shot.variants = [v];
          shot.activeVariant = 0;
        }
        if (kind === 'video') {
          v.videoUrl = dataUri;
          shot.status = 'video-ready';
        } else {
          v.imageUrl = dataUri;
          shot.status = 'image-ready';
        }
      }),

    setDefinitionVisual: (definitionId, dataUri) =>
      mutate((doc) => {
        const def = doc.definitions.find((d) => d.id === definitionId);
        if (def) def.visual = [{ id: `${definitionId}-upload`, imageUrl: dataUri }];
      }),
    generateParagraph: (paragraphId, kind) => runGeneration({ paragraphId, kind }, paragraphId),
    generateDefinition: (definitionId, feedback) =>
      runGeneration({ definitionId, kind: 'image', feedback }, definitionId),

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

    toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
    togglePlayer: () => set((s) => ({ playerOpen: !s.playerOpen })),
    toggleCost: () => set((s) => ({ showCost: !s.showCost })),
    setVideoResolution: (r) => {
      lsSet('sl.videoResolution', r);
      set({ videoResolution: r });
    },
    setVideoDuration: (d) => {
      lsSet('sl.videoDuration', d);
      set({ videoDuration: d });
    },

    setStepModel: (key, ref) =>
      mutate((doc) => {
        if (ref) doc.pipelineConfig[key] = ref;
        else delete doc.pipelineConfig[key];
      }),

    newProject: () => {
      const now = new Date().toISOString();
      setDoc({
        id: `doc-${crypto.randomUUID().slice(0, 8)}`,
        pipelineConfig: {},
        definitions: [],
        children: [{ type: 'paragraph', id: 'p-0', inlines: [] }],
        meta: { title: 'Untitled', createdAt: now, updatedAt: now },
      });
    },

    importProject: (doc) => setDoc(doc),

    toggleAgent: () => set((s) => ({ agentOpen: !s.agentOpen })),

    sendAgentMessage: (text) => {
      const doc = get().doc;
      let shots = 0;
      for (const block of doc?.children ?? []) {
        if (block.type === 'paragraph') for (const i of block.inlines) if (i.type === 'shot') shots++;
      }
      const defs = doc?.definitions.length ?? 0;
      const reply: AgentMessage = {
        role: 'assistant',
        text: `I can see your document (${shots} shot${shots === 1 ? '' : 's'}, ${defs} definition${
          defs === 1 ? '' : 's'
        }). My editing actions aren't wired up yet — that lands in a later phase as a reviewable JSON edit API. For now I'm a shell, but the conversation surface is here.`,
      };
      set((s) => ({ agentMessages: [...s.agentMessages, { role: 'user', text }, reply] }));
    },
  };
});
