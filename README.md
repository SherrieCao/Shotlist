# Shotlist

> A text-native interface for generative video authoring.
> **The document _is_ the video** — write a story, and it compiles into shots, images, and clips.

Shotlist is a clean-room reimplementation of concepts from the _Doki_ research paper
(Liu, Dontcheva, Li — Adobe Research, arXiv:2603.09072). No source from that project is used;
the name, branding, and UI identity are our own. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Status

A working end-to-end app, built bottom-up per the architecture's build order:

1. **`@shotlist/core`** — pure-TS brain: document AST, definitions + scoping, reference resolver, 3-stage prompt compiler, staleness, model config, JSON schema. Fully tested. ✓
2. **Provider adapters** — typed interfaces + keyless **Mock**, plus real adapters: OpenAI-compatible text (**Gemini / Together / OpenRouter / OpenAI**) and **fal** for image + video. ✓
3. **Server** — Express REST + SSE generation orchestrator, write-only key store, disk-persisted project. ✓
4. **Web** — React + **TipTap** editor: inline shot & definition blocks, `@mention` / `#hashtag` references, slash menu, dual-pane preview, settings. ✓
5. **Agent** — sidebar shell. ◐

Write a story, define `@characters` / `@scenes` and `#styles`, and each shot compiles into a
prompt → image (first frame) → video clip. Definitions resolve by scope (**global** everywhere,
**local** where referenced — including tagging a heading to style a whole section).

## Layout

```
packages/core/   @shotlist/core — pure, tested, no UI / no network
server/          Node + Express — holds keys, proxies providers, orchestrates generation
web/             React + TipTap + Zustand + Vite
docs/            ARCHITECTURE.md
```

## Getting started

```bash
pnpm install
pnpm -r test     # run the test suite (core + server + web)
pnpm dev         # start the server (:5174) and web client (:5173)
```

Then open **http://localhost:5173** — a sample project loads. Click **Image** / **Video** on a
shot to watch previews stream in live over SSE.

> Requires Node ≥ 20 and pnpm ≥ 10. Runs **keyless** out of the box via the Mock provider.

### Bringing real providers online

To generate real media, add a provider key one of two ways:

- **In-app:** **Settings → Provider keys** — pick a provider, paste its key, Save.
- **`.env`:** copy [`.env.example`](.env.example) to `.env` and fill in the keys you have.

Then in **Settings → Models per step**, point each step (prompt rewrite, image · text→image,
image · with reference, video) at a provider + model.

## Security

Provider keys are stored **server-side only** and are **write-only over the wire** — the browser can
set a key but can never read one back, and keys never enter the project JSON or the client bundle.
LAN binding (`0.0.0.0`) exposes a key-holding server; use only on trusted networks.

## License

MIT
