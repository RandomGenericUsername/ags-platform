---
id: BUG-005
title: "Consumer category surface is not always the context default: solid `ui` in a window is rejected"
kind: bug
status: in-progress
lane: 2
severity: high
links:
  openspec: none
  bmad: none
worktree: .worktrees/BUG-005/
branch: ticket/BUG-005-consumer-category-surface-override
repro: "node /tmp/opencode/bug005/repro.ts"
observed: "surfaces=[\"solid\"] is refused (\"window\" category resolves to dark-glass) and surfaces=[\"dark-glass\",\"solid\"] is refused (\"surfaces declares solid but no category paints it\"); the explicit surface:\"solid\" category is refused too."
expected: "the explicit surface:\"solid\" declaration reads and lints clean ([]), while the same declaration without the override keeps failing; the surface is where the glyph sits, the context only supplies a default."
---

# Consumer category surface is not always the context default: solid `ui` in a window is rejected

## Repro

```bash
cd /home/inumaki/Development/dotfiles/ags-platform
node /tmp/opencode/bug005/repro.ts
```

The script reads the shipped `icons.json`, builds the clipboard's real usage
(`ui` on a window surface) and runs the reader + lint.

## Observed

```text
surfaces=["solid"] refused: consumer "clipboard": category "Clipboard window" is a "window" category (icon surface "dark-glass"), which the consumer's "surfaces" [solid] does not declare
surfaces=["dark-glass","solid"] refused: consumer "clipboard": "surfaces" declares solid but no category paints it
explicit surface refused: consumer "clipboard": category "Clipboard window" is a "window" category (icon surface "dark-glass"), which the consumer's "surfaces" [solid] does not declare
```

## Why this is wrong (evidence)

- The corpus's `ui` group is `surface: solid` (`icons.json`: `"ui": { "surface":
  "solid", … }`) and is painted by two window apps: `ags-clipboard/ui/ItemCard.tsx:54-59`
  (`uiIcon` -> `registryProvider.resolve("ui", …)`) and
  `ags-wallpaper-selector/ui/OverlayWindow.tsx:101`
  (`registryProvider.resolve("ui", "search")`).
- `wallpaper-progress` is `surface: dark-glass` and is painted by a window/card
  too (`ags-notifications/ui/NotificationsWindow.tsx:94-412`).
- So context (`window`) and surface (`solid`/`dark-glass`) are ORTHOGONAL: the
  surface is where the glyph is painted (a property of the container); the
  context is what kind of slot it is. The single context→surface map
  (`ICON_SURFACE_FOR_CONTEXT`) can express a default but not the exception, and
  the reader/lint as written rejects the clipboard declaration outright.

## Expected

- `IconConsumerCategory` accepts an optional `surface?: IconSurface`.
- The RESOLVED category surface is `category.surface ?? ICON_SURFACE_FOR_CONTEXT[category.context]`.
- The declaration-level `surfaces` union and the per-category lint use the
  resolved surface, so `{ context: "window", surface: "solid", groups: ["ui"] }`
  reads and lints clean while the same category without the override still
  fails (the default is `dark-glass`).
- Bar/panel declarations that omit `surface` are unchanged.

## Acceptance

- [ ] `IconConsumerCategory` gains optional `surface`; the reader validates it
  as one of the icon surfaces and resolves explicit-over-default.
- [ ] `iconConsumerCategorySurface` (or equivalent) is exported and used by the
  reader's union/surface cross-check, `lintIconConsumer` and
  `iconConsumerAllows`.
- [ ] Tests: window+solid-only group fails by default and passes with
  `surface: "solid"`; `overlay` still defaults to `solid`; the union cross-check
  uses overrides; the bar declaration is unchanged; a bad/undeclared explicit
  surface is refused.
- [ ] Module doc + README state the rule ("the surface is where the glyph sits;
  the context only supplies a default").
- [ ] `make test exports typecheck-tests typecheck` green; annotated `v1.8.1`,
  merged/pushed; `v1.8.0` never moved.

## Evidence / verify

Filled at closeout.

## Deviations

Recorded at closeout.
