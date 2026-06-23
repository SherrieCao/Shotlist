# Shotlist

> A text-native interface for generative video authoring.
> **The document _is_ the video** — write a story, and it compiles into shots, images, and clips.

Shotlist is a clean-room reimplementation of concepts from the _Doki_ research paper
(Liu, Dontcheva, Li — Adobe Research, arXiv:2603.09072). No source from that project is used;
the name, branding, and UI identity are our own. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Status

Pre-implementation → scaffolding. Building bottom-up per the architecture's build order:

1. **`@shotlist/core`** — pure TS brain: document AST, definitions, resolver, prompt compiler, staleness, config, JSON schema (+ tests)
2. **Provider adapters** — interfaces + keyless **Mock** + real adapters (Gemini / Flux / Veo / Runway)
3. **Server** — Express REST + SSE, generation orchestrator, write-only key store, FFmpeg export
4. **Web** — React + TipTap editor, player, settings
5. **Agents** — sidebar + inline, over a JSON edit API

## Layout

```
packages/core/   @shotlist/core — pure, tested, no UI / no network
server/          Node + Express — holds keys, proxies providers, orchestrates generation
web/             React + TipTap + Zustand + Vite
docs/            ARCHITECTURE.md, (PROVIDERS.md, SECURITY.md to come)
```

## Getting started

```bash
pnpm install
pnpm test        # run the test suite (core + server)
pnpm dev         # start the server (:5174) and web client (:5173)
```

Then open **http://localhost:5173** — a sample project loads. Click **Image** / **Video** on a
shot (or **Generate all**) to watch placeholder previews stream in live over SSE.

> Requires Node ≥ 20 and pnpm ≥ 10. Runs **keyless** out of the box via the Mock provider —
> paste real keys later via the in-app Settings panel or `.env` (see [`.env.example`](.env.example)).

> **Editor note:** the v1 web client is a React + Zustand document view. The TipTap rich-text
> editor (slash menu, inline marks) described in the architecture is the planned next pass; the
> component structure leaves a clean seam for it.

## Security

Provider keys are stored **server-side only** and are **write-only over the wire** — the browser can
set a key but can never read one back. LAN binding (`0.0.0.0`) exposes a key-holding server; use only
on trusted networks. Details in `docs/SECURITY.md`.

## License

MIT
