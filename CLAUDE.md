# CLAUDE.md

Guidance for working in this repo. Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full design — this file is the short, enforceable version.

## What this is

**Shotlist** — a text-native interface for generative video authoring. The document _is_ the video: a story written in a rich editor compiles into shots → images → video clips. Clean-room reimplementation of concepts from the _Doki_ paper (arXiv:2603.09072); no source borrowed, our own name/branding/UI.

**Owner's priority order (when trade-offs arise):** clean & extensible architecture → faithful UI/UX → working end-to-end demo.

## The non-negotiable rules

1. **Dependency arrows point one way.** `@shotlist/core` is pure TypeScript with **zero runtime deps, no UI, no network, no Node APIs**. It never imports from `server/` or `web/`. The server imports `core` + provider adapters. The web client imports `core` _types only_. If you're tempted to `import` upward, you're solving the problem in the wrong layer.
2. **The core defines seams, not implementations.** Anything needing the network (e.g. the prompt-rewrite stage) takes an injected function (`TextCompletionFn`). Core stays testable with fakes; the server supplies the real impl.
3. **Keys are write-only over the wire.** `PUT /settings` stores a key server-side; `GET /settings` returns status only (`set`/`not set`), never values. The client never talks to providers — all provider calls originate server-side. Keys never enter the browser bundle and are never written into project JSON.
4. **Keyless by default.** The repo must clone-and-run with no keys via the **Mock** provider (deterministic placeholder media). Never make a real key required to boot.
5. **The document is the source of truth.** Staleness/outdating is pure and derived from inputs. A per-shot model override change marks **only that shot** stale, not the document.
6. **Pure functions stay pure.** Resolution logic (`resolveModel`, reference resolution, staleness, compile) are deterministic pure functions — no I/O, no clocks, no randomness baked in. Pass those in.

## Layout

```
packages/core/   @shotlist/core — the brain. Most-tested layer.
server/          Express — keys, provider proxy, generation orchestrator, FFmpeg export
web/             React + TipTap + Zustand + Vite
docs/            ARCHITECTURE.md (+ PROVIDERS.md, SECURITY.md to come)
```

## Conventions

- **Monorepo:** pnpm workspaces. Package manager is **pnpm** (not npm/yarn). Run things from root with `pnpm -r <script>` or scope with `--filter`.
- **TypeScript:** strict, ESM (`"type": "module"`). All packages extend `tsconfig.base.json`.
- **Tests:** **vitest**. Core is the most-tested layer — add tests alongside logic, not after. `pnpm test` runs them.
- **Resolution precedence** (memorize it — model config _and_ asset selection follow the same mental model): `per-shot override > heading-scoped > document config > built-in default`.
- **Built-in default models:** Gemini 2.5 Flash (text), Flux Kontext Pro (image), Veo 3 Fast (video).
- **Pipeline steps:** `agent · rewrite-image · rewrite-video · image · video`.
- **Adding a provider:** implement the interface in `server/src/providers/`, register in `server/src/providers.config.ts`. It then appears in the settings model-picker automatically. (See `docs/PROVIDERS.md`.)

## Engineering principles

Four working principles (adapted from the Karpathy CLAUDE.md). They reinforce the owner's priority order — keep them in mind on every non-trivial change:

1. **Think before coding.** Surface ambiguity before writing. If a request has more than one reasonable reading, present the interpretations and pick one explicitly — don't silently assume. Cheaper to ask than to unwind.
2. **Simplicity first.** Build only what's requested. No speculative abstractions, no "might need it later" layers. The simplest thing that satisfies the spec wins; complexity must earn its place. (`code-simplifier` plugin enforces this mechanically.)
3. **Surgical changes.** Touch only the code the task requires. Preserve surrounding style and idiom. No drive-by refactors of unrelated sections — if something nearby is wrong, flag it, don't silently rewrite it.
4. **Goal-driven execution.** Turn vague asks into verifiable success criteria (a failing test, an observable behavior), then loop until green. State the criteria up front so "done" is unambiguous.

## UI doctrine — simple, yet expandable (the Notion model)

The editor must feel as simple as a blank page and expand as far as a power user needs — the way Notion does. That comes from a few rules, not from piling on features:

1. **One primitive: the block.** Everything in the document is a composable block or inline mark (paragraph, heading, shot node, `@mention`/`#hashtag` mark, `[audio]`). New capability = a new block/mark type, **not** a new screen, mode, or panel. Expandability comes from composition, not configuration sprawl.
2. **Progressive disclosure.** Show nothing until it's needed. Insert via the slash menu; reveal affordances (inline agent bubble, variant switcher, shot status) on hover/selection. The resting state is always a clean document.
3. **The document is the UI.** Text is the primary surface; chrome must not compete with it. The sidebar agent, settings, and player are secondary surfaces that stay out of the way until summoned.
4. **Keyboard-first, text-native.** Every action is reachable by typing. If a feature can only be done with the mouse, reconsider it.
5. **Prefer a block over a toggle.** When adding capability, reach for a new block type or slash command before adding a mode/setting. Fewer modes, more primitives.

The full, working rationale + examples live in the `shotlist-design` skill (`.claude/skills/shotlist-design/`). Read it before building editor UI.

## Build order

Bottom-up: **core → providers (Mock first) → server → web → agents → docs/run scripts.** Don't build a layer before the one it depends on is testable.

## Working agreements

- This is a fresh project being built **step-by-step**. Prefer small, reviewable increments over big drops.
- When the AI models or providers are in scope, check the latest Claude model IDs / pricing rather than guessing.
- Don't commit secrets. `.env` and `server/secrets/secrets.json` are gitignored — keep it that way.

## Tooling / plugins

This project standardizes on these Claude Code plugins (from `claude-plugins-official`):

- **frontend-design** — production-grade UI; use when building editor/player/settings surfaces (pair with the `shotlist-design` skill).
- **typescript-lsp** — real TS diagnostics, go-to-def, rename across the monorepo.
- **code-simplifier** — run on changed code to enforce "Simplicity First."
- **claude-md-management** — keep this file coherent as the project grows.
- Already active: **feature-dev**, **code-review**, **commit-commands**, **hookify**.

Install with `/plugin install <name>@claude-plugins-official`.
