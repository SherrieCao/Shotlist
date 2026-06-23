# Shotlist — Architecture Design

> A text-native interface for generative video authoring.
> The document *is* the video: write a story, and it compiles into shots, images, and clips.

**Status:** design draft (pre-implementation)
**Working name:** Shotlist (single config constant — trivial to rename)
**This is a clean-room reimplementation** built from the published description of the *Doki* research paper (Liu, Dontcheva, Li — Adobe Research, arXiv:2603.09072). No source from that project is used. Concepts and methods are reimplemented; name, branding, and UI identity are our own.

---

## 1. Goals & non-goals

### Goals
1. **The representation is the product.** A standalone, UI-free, network-free core package that models the document → sequence → shot hierarchy, the definition system, reference resolution, and the prompt-compilation pipeline. Everything else depends on it; it depends on nothing.
2. **Faithful feature set.** Definitions (@mentions / #hashtags), global + heading scoping, inline shots, shot variants, inline bracketed audio, two AI agents (sidebar + inline), staged text→image→video generation, JSON project export/import.
3. **Pluggable providers, configured per step.** Developers register provider adapters + keys, then assign a model to each pipeline step, with per-shot overrides.
4. **Runs locally, accessible over LAN.** `npm run dev` brings up a Node server (holds keys, proxies providers) + a web client. Server binds `0.0.0.0` for trusted local-network access.
5. **Runs keyless out of the box** via a Mock provider, so the repo is clonable and explorable before anyone pastes in API keys.

### Non-goals (v1)
- Not a replacement for professional NLEs (no multi-track timeline, no frame-level compositing).
- No multi-user real-time collaboration / auth system. Single trusted local user/dev.
- Not hardened for public internet exposure. LAN/dev use only (see §8 Security).

### Milestone priority (per project owner)
1. Clean, extensible architecture
2. Faithful UI/UX match
3. Working end-to-end demo

---

## 2. System overview

```
┌──────────────────────────────────────────────────────────────┐
│  WEB CLIENT  (React + TipTap)                                  │
│  • document editor: slash menu, @mention / #hashtag marks,     │
│    inline shot nodes, status indicators, variants              │
│  • sidebar agent panel + inline agent bubble                   │
│  • settings: provider keys (write-only), per-step model config │
│  • built-in video player + export menu                         │
└───────────────▲───────────────────────────┬──────────────────┘
                │  REST (state/config)       │  SSE (gen progress)
                │  keys NEVER sent to client  │
┌───────────────┴───────────────────────────▼──────────────────┐
│  NODE SERVER  (Express)                                         │
│  • holds API keys (.env + write-only settings store)           │
│  • proxies all provider calls (client never talks to providers)│
│  • generation orchestrator (text→image→video, queue, SSE)      │
│  • FFmpeg: stitch shots → final video, export                  │
│  • project persistence (JSON load/save)                        │
├────────────────────────────────────────────────────────────────┤
│  PROVIDER REGISTRY                                              │
│  TextProvider │ ImageProvider │ VideoProvider  (interfaces)     │
│  built-ins: Gemini · Flux Kontext · Veo · Runway · Mock        │
└───────────────▲───────────────────────────────────────────────┘
                │  depends on
┌───────────────┴───────────────────────────────────────────────┐
│  @shotlist/core   (pure TS — no UI, no network)                │
│  • document AST (document/paragraph/shot)                      │
│  • definition system (@mentions, #hashtags, scoping)           │
│  • reference resolver                                          │
│  • prompt compiler (user → structured → rewritten*)            │
│  • outdating / staleness logic                                 │
│  • pipeline-config resolver (per-step + per-shot)              │
│  • JSON (de)serialization + schema                             │
└────────────────────────────────────────────────────────────────┘
        *rewrite step calls an injected TextProvider; the core
         defines the seam, the server supplies the implementation.
```

**Dependency rule:** arrows point one way. `core` never imports from server or client. Server imports `core` + provider adapters. Client imports `core` types only (for shared shapes), never server internals.

---

## 3. Repository layout

A monorepo (npm/pnpm workspaces) keeps the boundaries enforceable at the package level.

```
shotlist/
├─ package.json                # workspace root, run scripts
├─ pnpm-workspace.yaml
├─ .env.example                # documented keys, all optional
├─ .gitignore                  # .env, secrets.json, /outputs
├─ README.md
├─ LICENSE                     # MIT (project owner to confirm)
├─ docs/
│  ├─ ARCHITECTURE.md          # this file
│  ├─ PROVIDERS.md             # how to add an adapter
│  └─ SECURITY.md              # LAN exposure, key handling
│
├─ packages/
│  └─ core/                    # @shotlist/core — pure, tested, no deps on UI/net
│     ├─ src/
│     │  ├─ ast/               # node types + builders
│     │  │  ├─ types.ts        # Document, Paragraph, Shot, Definition, …
│     │  │  └─ guards.ts
│     │  ├─ definitions/       # @mention / #hashtag model + scoping
│     │  │  ├─ registry.ts
│     │  │  └─ scope.ts        # global (#all) / heading / local resolution
│     │  ├─ resolve/           # reference resolution
│     │  │  ├─ references.ts   # @x/#y → definition, incl. implicit refs
│     │  │  └─ imageRefs.ts    # which preview images feed a shot
│     │  ├─ compile/           # the 3-stage prompt pipeline
│     │  │  ├─ structured.ts   # user prompt + defs → structured prompt
│     │  │  ├─ rewrite.ts      # structured → rewritten (uses TextProvider seam)
│     │  │  └─ pipeline.ts     # orchestrates the stages (pure)
│     │  ├─ config/            # pipeline/model configuration
│     │  │  ├─ types.ts        # PipelineConfig, StepModelRef, overrides
│     │  │  └─ resolveModel.ts # precedence resolver (see §6)
│     │  ├─ staleness/         # outdating logic
│     │  │  └─ outdating.ts    # what changed → which shots go stale
│     │  ├─ serialize/         # JSON schema + load/save
│     │  │  ├─ schema.ts
│     │  │  └─ io.ts
│     │  └─ index.ts           # public surface
│     ├─ test/                 # vitest — the core is the most-tested layer
│     └─ package.json
│
├─ server/                     # Node + Express
│  ├─ src/
│  │  ├─ index.ts              # bind 0.0.0.0, mount routes
│  │  ├─ routes/
│  │  │  ├─ project.ts         # load/save JSON
│  │  │  ├─ generate.ts        # POST gen jobs, SSE progress
│  │  │  ├─ config.ts          # GET/PUT pipeline config
│  │  │  ├─ providers.ts       # list providers; key status (masked)
│  │  │  ├─ settings.ts        # PUT keys (write-only); GET = masked status
│  │  │  ├─ agent.ts           # sidebar + inline agent edit API
│  │  │  └─ export.ts          # FFmpeg stitch + download
│  │  ├─ providers/            # adapters implementing core interfaces
│  │  │  ├─ types.ts           # TextProvider/ImageProvider/VideoProvider
│  │  │  ├─ registry.ts        # built-ins + custom registration
│  │  │  ├─ gemini.ts
│  │  │  ├─ flux.ts
│  │  │  ├─ veo.ts
│  │  │  ├─ runway.ts
│  │  │  ├─ openaiCompat.ts    # generic adapter (stretch; see §5)
│  │  │  └─ mock.ts            # keyless default
│  │  ├─ orchestrator/         # job queue, staged generation, SSE bus
│  │  ├─ media/                # FFmpeg wrapper, file store
│  │  ├─ secrets/              # write-only key store (.env + secrets.json)
│  │  └─ providers.config.ts   # <-- developers register new adapters here
│  └─ package.json
│
└─ web/                        # React + TipTap + Zustand + Vite
   ├─ src/
   │  ├─ editor/
   │  │  ├─ extensions/        # TipTap nodes/marks
   │  │  │  ├─ ShotNode.ts     # inline shot w/ preview + status + variants
   │  │  │  ├─ MentionMark.ts  # @character/@scene/@ingredient/@frame
   │  │  │  ├─ HashtagMark.ts  # #style/#camera/#composition/#ambience
   │  │  │  ├─ AudioMark.ts    # [bracketed] audio notation
   │  │  │  └─ SlashMenu.ts
   │  │  └─ Editor.tsx
   │  ├─ agents/               # sidebar panel + inline bubble
   │  ├─ settings/             # keys (write-only UI) + per-step model picker
   │  ├─ player/               # built-in shot-aware player
   │  ├─ state/                # Zustand stores
   │  └─ api/                  # typed REST/SSE client
   └─ package.json
```

---

## 4. The core representation (`@shotlist/core`)

### 4.1 Document AST

Three-level hierarchy, mirroring the paper: **document = video, paragraph = sequence, sentence/marker = shot.**

```ts
interface DocumentNode {
  id: string;
  pipelineConfig: PipelineConfig;        // doc-level model assignments (§6)
  definitions: DefinitionRegistry;       // all @mentions / #hashtags
  children: BlockNode[];                  // headings + paragraphs, in order
  meta: { title?: string; createdAt: string; updatedAt: string };
}

type BlockNode = HeadingNode | ParagraphNode;

interface HeadingNode {
  type: 'heading';
  id: string;
  level: 1 | 2 | 3;
  text: string;
  scopedDefs?: DefinitionRef[];          // defs that apply within this heading
}

interface ParagraphNode {                // == a sequence
  type: 'paragraph';
  id: string;
  inlines: Inline[];                      // text runs, mention/hashtag refs, shots, audio
}

type Inline = TextRun | RefInline | ShotInline | AudioInline;

interface ShotInline {                    // == a shot (atomic visual unit)
  type: 'shot';
  id: string;
  promptText: string;                     // raw user text following the marker
  variants: ShotVariant[];                // ≥1; index 0 is active
  activeVariant: number;
  status: ShotStatus;
  modelOverride?: Partial<PipelineConfig>; // per-shot model override (§6)
}

type ShotStatus =
  | 'idle'
  | 'generating-image' | 'image-ready'
  | 'generating-video' | 'video-ready'
  | 'outdated' | 'error';

interface ShotVariant {
  id: string;
  imageUrl?: string;
  videoUrl?: string;
  usedPrompt?: CompiledPrompt;            // provenance: what actually got sent
}
```

### 4.2 Definition system

```ts
type DefinitionKind =
  // @mentions — nouns
  | 'character' | 'scene' | 'ingredient' | 'frame'
  // #hashtags — adjectives
  | 'style' | 'camera' | 'composition' | 'ambience';

interface Definition {
  id: string;
  sigil: '@' | '#';
  kind: DefinitionKind;
  name: string;                           // e.g. "corgi", "all", "filmnoir"
  description: string;
  visual?: ShotVariant[];                 // optional visual definition (reference image)
  scope: 'global' | 'heading' | 'local';  // global == name "all"
  scopeHeadingId?: string;
}
```

Definitions can nest (a character description may reference other defs). Renaming or editing a definition propagates to all references and triggers staleness (§4.4).

### 4.3 Prompt compilation (the 3-stage pipeline)

```
user prompt        →  structured prompt        →  rewritten prompt
(raw editor text)     (refs resolved against        (LLM-polished,
                       definitions; tree form)       model-optimized)
```

```ts
interface CompiledPrompt {
  user: string;
  structured: string;          // DESCRIPTION + resolved DEFINITIONS block
  rewritten?: string;          // produced via injected TextProvider
  imageRefs: string[];         // chosen reference image URLs (≤4 for Flux)
}

// The rewrite stage needs a model, but core stays network-free:
interface TextCompletionFn {
  (input: { system: string; prompt: string }): Promise<string>;
}
// core exposes compile(doc, shotId, { rewrite?: TextCompletionFn })
// → server passes a real impl; tests pass a fake. Core imports nothing.
```

Image-reference selection mirrors the paper: a definition's own preview image; the preceding shot's image within the same paragraph (sequence continuity); plus optional LLM-inferred implicit references (a location reintroduced later). Capped to the image model's limit (Flux Kontext: 4).

### 4.4 Staleness / outdating

Pure function: given a change (edited definition, edited shot text, changed model), return the set of shot IDs whose outputs no longer match their inputs → mark `outdated`. This is what keeps "the document is the source of truth" honest. Crucially, a **per-shot model override change marks only that shot stale**, not the document.

### 4.5 JSON serialization

The whole document + definitions + config serializes to a single JSON file (export/import, the paper's third export format). The schema lives in `serialize/schema.ts` and is the contract the agent edit-API (§7) operates against.

---

## 5. Provider adapters

Three interfaces; the core pipeline depends only on these shapes (the text one via the seam in §4.3).

```ts
interface TextProvider {
  id: string;                                    // "gemini"
  models: string[];                              // ["gemini-2.5-flash","gemini-2.5-pro"]
  complete(req: TextRequest): Promise<string>;   // agents + rewriting
}

interface ImageProvider {
  id: string;                                    // "flux"
  models: string[];
  maxReferenceImages: number;                    // Flux Kontext: 4
  generate(req: ImageRequest): Promise<MediaResult>;
}

interface VideoProvider {
  id: string;
  models: string[];
  clipSeconds: number;                           // Veo: 8, Runway Gen4: 5
  supportsAudio: boolean;                        // Veo 3 / 3 Fast: true
  generate(req: VideoRequest): Promise<MediaResult>;
}
```

**Built-ins (reference adapters):** Gemini (text), Flux Kontext (image, image-conditioned), Veo (video, audio-capable), Runway (video), and **Mock** (all three — deterministic placeholder media, keyless).

**Adding a provider (your chosen path — config + class):**
1. Write a class implementing the relevant interface in `server/src/providers/`.
2. Register it in `server/src/providers.config.ts`.
3. It appears in the settings model-picker automatically.

*(An OpenAI-compatible generic adapter — URL + key, no code — is noted as a future convenience but not required for v1, per your choice.)*

---

## 6. Per-step model configuration

### Pipeline steps
`agent` · `rewrite-image` · `rewrite-video` · `image` · `video`
(rewrite is split so image vs. video prompt-rewriting can use different models, as the paper's two rewriters suggest.)

```ts
interface StepModelRef { providerId: string; model: string; }

interface PipelineConfig {
  agent?:        StepModelRef;
  rewriteImage?: StepModelRef;
  rewriteVideo?: StepModelRef;
  image?:        StepModelRef;
  video?:        StepModelRef;
}
```

### Resolution precedence
Mirrors the definition-scoping mental model, so model selection and asset selection feel the same:

```
per-shot override  >  heading-scoped config  >  document pipelineConfig  >  built-in default
```

`config/resolveModel.ts` is a pure function `(doc, shotId, step) → StepModelRef`. Built-in defaults match the paper: Gemini 2.5 Flash (text), Flux Kontext Pro (image), Veo 3 Fast (video).

**Note on scope:** the data model + resolver for per-shot overrides ships from day one (cheap, and required for correct staleness). The per-shot **UI picker** is deferred to a later pass — it doesn't change the data model.

---

## 7. AI agents

Two agents, both operating through one **JSON edit API** against the document schema (§4.5) — this is what makes AI edits transparent and revisable, the paper's "common ground."

- **Sidebar agent:** turn-based, full-document context + conversational memory. Multi-step edits (restructure, add shots, fix pacing).
- **Inline agent:** appears on text selection. Three actions — *Enhance* (more descriptive), *Create Definition* (selection → reusable @def + replace with reference), *Custom Request*.

```ts
interface AgentEdit {
  id: string;
  target: { type: 'definition'|'shot'|'paragraph'|'heading'; nodeId: string }
        | { type: 'insert'; afterNodeId: string };
  newContent: SerializedNode | string | null;   // null = delete
  description: string;                            // shown to user in the diff
}
// An agent turn returns AgentEdit[]; the server validates against the
// schema, applies them, recomputes staleness, streams the diff to the client.
```

Edits are applied to the document and highlighted (accept/revise), never executed blindly.

---

## 8. Security model (LAN + write-only keys)

Because you chose **server-stored keys editable from the UI** *and* **LAN access**, these two facts interact, so the rules are explicit:

1. **Keys are write-only over the wire.** `PUT /settings` accepts a key and stores it server-side. `GET /settings` returns **status only** (`set` / `not set`) — never values. The browser can set a key but can never read one back. This is the single most important rule: it's what prevents anyone on the LAN from lifting credentials through the settings page.
2. **The client never talks to providers.** All provider calls originate server-side. Keys never enter the browser bundle, never appear in client network requests.
3. **Secrets are gitignored.** Written to `.env` / `secrets/secrets.json`, both in `.gitignore`. Never written into the project JSON (which is meant to be shared/exported).
4. **Binding is opt-in and documented.** Default bind documented in `SECURITY.md`: `127.0.0.1` is the safe default; `0.0.0.0` (LAN) is a deliberate flag. The README states plainly: LAN binding exposes a key-holding server to everyone on the network — use only on trusted networks, never port-forward to the public internet.
5. **No auth in v1** is a *consequence* of the above, not an oversight — single trusted local user. If multi-user is ever wanted, it's an additive layer, not a redesign.

---

## 9. Generation orchestration

- **Staged pipeline** per shot: `text → image (preview / first frame) → video`. Image first is faithful *and* practical — previewing is cheap, video is expensive; the paper cites the cost gap as the reason creators preview before committing.
- **Paragraph-level generation:** a paragraph (sequence) generates its eligible shots in order, feeding each shot's image as context to the next (continuity). Logic mirrors the paper's shot-generation algorithm: skip up-to-date shots, regenerate only stale/idle ones, pick image-vs-video by state.
- **Progress over SSE:** status transitions (`generating-image` → `image-ready` → …) stream to the client to drive the inline status indicators.
- **Export via FFmpeg:** stitch active variants in document order → single video; also export per-shot zip and project JSON (the paper's three export formats).

---

## 10. Tech stack

| Layer    | Choice |
|----------|--------|
| Core     | TypeScript, zero runtime deps; **vitest** for tests |
| Server   | Node + Express; SSE for progress; **fluent-ffmpeg** wrapper |
| Client   | React + **TipTap** (editor) + **Zustand** (state) + Vite |
| Mono     | pnpm workspaces |

**Licensing watch-list** (normal hygiene, owner to verify — not legal advice):
- TipTap core is MIT; some extensions/Pro are commercially licensed — stick to open extensions or build custom nodes.
- FFmpeg: LGPL vs GPL depends on build; document the build, don't bundle GPL components without intending copyleft.
- Provider API ToS govern usage *and* output ownership/redistribution — surface these to users in `docs/PROVIDERS.md`.
- React / Express / Zustand / vitest: MIT.

---

## 11. Build order (proposed)

1. **`@shotlist/core`** — AST, definitions, resolver, prompt compiler, staleness, config resolver, JSON schema + **tests**. (The testable brain; everything leans on it.)
2. **Provider interfaces + Mock + one real adapter each** (Gemini / Flux / Veo). Keyless run works here.
3. **Server** — REST + SSE, orchestrator, write-only secrets store, FFmpeg export.
4. **Web** — TipTap editor (shot node, mention/hashtag marks, slash menu, status), player, settings (write-only keys + per-step picker).
5. **Agents** — sidebar + inline on the JSON edit API.
6. **README, run scripts, docs** (SECURITY.md, PROVIDERS.md).

Per-shot model **UI** picker and the OpenAI-compatible generic adapter are explicit later-pass items.

---

## 12. Open questions for next session

- Heading levels: cap at 3, or arbitrary depth for scoping?
- Variants: fixed at 3 (paper default) or configurable?
- Agent memory persistence: in-document, or separate session store?
- Project storage: flat JSON files on disk, or embed a tiny DB (SQLite) for multi-project management?
- License file: confirm MIT (vs Apache-2.0, which adds an explicit patent grant — possibly worth it given the Adobe-patent question raised earlier).
