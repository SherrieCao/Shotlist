---
name: shotlist-design
description: Shotlist's UI design system and doctrine — simple, yet expandable like Notion. Use whenever building or changing any web/editor/player/settings surface, adding a TipTap block/mark, designing an interaction, or making a layout/spacing/typography/color/motion decision. Read this before writing frontend code.
---

# Shotlist Design Doctrine

The goal: an interface as simple as a blank page that expands as far as a power user needs — the way Notion does. Simplicity and expandability are **not** in tension here; both come from the same move — **fewer primitives, composed more ways** — not from adding features, modes, or panels.

Pair this with the official **frontend-design** plugin: that plugin makes things look production-grade and intentional; this skill keeps them simple, composable, and on-brand for Shotlist.

## The five rules (memorize)

1. **One primitive: the block.** Every visible thing in the document is a composable block or inline mark — `paragraph`, `heading`, `shot` node, `@mention`/`#hashtag` mark, `[audio]`. New capability ⇒ a new block/mark type, **never** a new screen, mode, or modal. Expandability is composition, not configuration.
2. **Progressive disclosure.** The resting state is a clean document. Insert via the **slash menu**; reveal affordances (inline agent bubble, variant switcher, shot status, drag handle) on hover/selection only. Nothing shouts until summoned.
3. **The document is the UI.** Text is the primary surface; chrome must never compete with it. Sidebar agent, settings, and player are secondary surfaces — present when called, invisible otherwise.
4. **Keyboard-first, text-native.** Every action is reachable by typing (slash menu, `@`, `#`, `[`). If something is mouse-only, reconsider it. Mouse affordances are a convenience layer over a keyboard-complete model.
5. **Prefer a block over a toggle.** Adding capability? Reach for a new block type or slash-menu command before a mode or setting. Fewer modes, more primitives. A settings page that grows unbounded is a design smell.

## How the rules land in Shotlist

| Surface | Doctrine in practice |
|---|---|
| **Slash menu** | The single insertion point for every block: shot, heading, definition, audio. One mental model for "add anything." |
| **Shot node** | Inline block. Collapsed = a quiet chip with a status dot. Hover/select reveals preview thumb, variant switcher, regenerate, model badge. Never a wall of controls at rest. |
| **`@mention` / `#hashtag`** | Inline marks, typed inline. `@` = nouns (character/scene/ingredient/frame), `#` = adjectives (style/camera/composition/ambience). Autocomplete on type; click to inspect/edit the definition. |
| **Inline agent** | Appears on text selection as a small bubble (Enhance · Create Definition · Custom). Disappears when selection clears. Edits land as a reviewable diff, never applied blindly. |
| **Sidebar agent** | A summonable panel, collapsed by default. Conversational, full-doc context. Does not steal width from the document when closed. |
| **Status indicators** | A single dot/label per shot reflecting `idle → generating → ready → outdated/error`. Streamed over SSE. Quiet, peripheral, never a progress-bar circus. |
| **Settings** | Secondary surface. Provider keys (write-only inputs) + per-step model picker. Resist growth — new capability should usually be a block, not a setting. |

## Design tokens (define once, reference everywhere)

Centralize as CSS variables / a tokens module; never hardcode raw values in components. (Cherry-picked from design-system-architect thinking — kept minimal.)

- **Spacing:** a single 4px-based scale (`4 8 12 16 24 32 48 64`). No off-scale margins.
- **Type:** one humanist sans for the document; a restrained scale (e.g. `13 / 15 / 16 / 20 / 28`). Body text is the hero — generous line-height (~1.6), comfortable measure (~70ch max).
- **Color:** restrained, mostly neutral. One accent for interactive/active state. Status colors are semantic and few (neutral/working/ready/stale/error). Must meet **WCAG AA** contrast.
- **Radius & elevation:** a couple of radii, soft shadows only where they earn focus (popovers, the agent bubble). The document itself is flat.
- **Motion:** fast and purposeful (120–200ms ease-out) for disclosure; nothing decorative that delays input. Respect `prefers-reduced-motion`.
- **Theme:** author tokens so light/dark is a token swap, not a component rewrite.

## Component composition

- **Compose, don't configure.** Small primitives (`Chip`, `Popover`, `StatusDot`, `Menu`) assembled into features. Avoid one mega-component with 15 boolean props — that's a toggle pile in disguise.
- **State lives in the document, rendered by components.** Per the core's "document is the source of truth," UI reads from the AST/Zustand store and stays declarative. No UI-local truth that the document doesn't own.
- **Accessibility is non-negotiable:** every interactive element keyboard-reachable and focus-visible; ARIA roles on menus/popovers; the editor usable with a screen reader. (Cherry-picked from ui-design-expert / Apple HIG.)

## Anti-patterns (don't)

- ❌ A new top-level panel/tab for a feature that could be a block or slash command.
- ❌ Controls shown at rest that could be hover/selection-revealed.
- ❌ A settings toggle where a block type would do.
- ❌ Hardcoded spacing/color/type values bypassing tokens.
- ❌ Modal dialogs that interrupt the writing flow (prefer inline, dismissible surfaces).
- ❌ Mouse-only interactions with no keyboard path.
- ❌ Chrome that permanently narrows the document.

## Checklist before shipping a UI change

- [ ] Is the resting state still a clean document?
- [ ] Did I add a primitive (block/mark) rather than a mode/panel/toggle?
- [ ] Is every new action reachable from the keyboard?
- [ ] Tokens used for all spacing/type/color/motion — nothing hardcoded?
- [ ] AA contrast, focus-visible, ARIA on interactive elements?
- [ ] Does it read state from the document, not invent local truth?
