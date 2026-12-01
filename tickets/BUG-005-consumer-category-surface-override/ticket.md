---
id: BUG-005
title: "Consumer category surface is not always the context default: solid `ui` in a window is rejected"
kind: bug
status: done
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

- [x] `IconConsumerCategory` gains optional `surface`; the reader validates it
  as one of the icon surfaces and resolves explicit-over-default.
- [x] `iconConsumerCategorySurface` (or equivalent) is exported and used by the
  reader's union/surface cross-check, `lintIconConsumer` and
  `iconConsumerAllows`.
- [x] Tests: window+solid-only group fails by default and passes with
  `surface: "solid"`; `overlay` still defaults to `solid`; the union cross-check
  uses overrides; the bar declaration is unchanged; a bad/undeclared explicit
  surface is refused.
- [x] Module doc + README state the rule ("the surface is where the glyph sits;
  the context only supplies a default").
- [x] `make test exports typecheck-tests typecheck` green; annotated `v1.8.1`,
  merged/pushed; `v1.8.0` never moved.

## Evidence / verify

Run from `.worktrees/BUG-005/`, branch
`ticket/BUG-005-consumer-category-surface-override`, base `3d55b3a` (main,
`v1.8.0`).

| Claim | Command | Result |
| --- | --- | --- |
| Repro after the fix | `node /tmp/opencode/bug005/repro.ts` | no-override forms still refused (`"window" category (icon surface "dark-glass") … [solid]`; `"surfaces" declares solid but no category paints it`); `explicit surface lint: []` |
| Full pure suite | `make test` | `tests 235 / pass 235 / fail 0`, exit 0 (was 230; +5) |
| Package/export gate | `make exports` | `tests 2 / pass 2 / fail 0`, exit 0 |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| Declaration/lint suite | `node --test tests/icon-consumers.test.ts` | 23 pass / 0 fail, including `a category may override the context's default surface`, `the overlay default still resolves to solid`, `the surfaces union uses the resolved category surfaces`, `an explicit category surface must be an icon surface`, `the bar declaration without a surface still uses wallpaper` |

The override test asserts the exact pair: the same `window` + `ui` category
fails with the default (`dark-glass`) and passes with `surface: "solid"`;
`iconConsumerAllows` answers `solid` true / `dark-glass` false for it.

## Commits

| Commit | Subject |
| --- | --- |
| `566039e` | `tickets: file BUG-005 consumer category surface override` |
| this closeout commit | `fix(BUG-005): let a consumer category declare its surface` (tagged `v1.8.1`) |

## Pin values (reported, not edited)

`dotfiles-v3/dotfiles/provisioning/program-tuple.yaml` at closeout:

```text
ags-platform: v1.6.0   (this slice needs v1.8.1)
contracts: v0.14.0
dotfiles-assets: v1.2.1
```

No composition file was edited.

## Deviations

- The resolved surface is exposed as `iconConsumerCategorySurface(category)`
  and used by the reader's union cross-check, `lintIconConsumer` and
  `iconConsumerAllows`; `iconSurfaceForContext` stays the documented DEFAULT.
- A category object only carries `surface` when the author declared it (the
  reader does not materialise the default), so existing declarations and their
  JSON round-trips are byte-stable. `IconConsumerCategory.surface` is optional.
- `readIconConsumerList` gets the override for free (same reader); no list-format
  change.

## Status

Complete on `ticket/BUG-005-consumer-category-surface-override`, worktree
`.worktrees/BUG-005/`, base `3d55b3a` (main, `v1.8.0`). Annotated `v1.8.1`
tagged on the closeout commit and merged fast-forward to `main`; `v1.8.0` is
never moved. No other-repo edit and no pin edit.
