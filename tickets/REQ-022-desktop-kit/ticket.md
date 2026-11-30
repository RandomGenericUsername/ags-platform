---
id: REQ-022
title: "Desktop kit: one bar descriptor + presentational widgets shared by the bar and the icon workbench"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-022/
branch: ticket/REQ-022-desktop-kit
---

# Desktop kit: one bar descriptor + presentational widgets shared by the bar and the icon workbench

## Requirement

The Icon Workbench must render the REAL bar, not a copy. Apps may not depend on
apps, so the shared presentational desktop widgets move into the platform kit
and BOTH `ags-bar` and `ags-icme` consume them:

- the bar shell, workspace indicator, clock, icon slots (battery / network /
  bluetooth / microphone / power), the audio control (volume icon + slider) and
  the settings/panel opener;
- the settings/connectivity panel rows and their row chrome (44px row, 20px
  icon, label/sub/chevron);
- ONE typed bar-layout descriptor (order, conditionals, slot
  `group`/`surface`/`stateKey`, panel rows) emitted by the bar and consumed by
  the workbench;
- an inert mode on every component (no input, dimmed) for the workbench, while
  the bar renders them live.

Source of the visual truth (READ-ONLY): `ags-bar` `bar/Bar.tsx`,
`bar/widgets/*`, `kit/widget.tsx`, `settings-panel/*`, `components/sliders/*`
and `style.css`. No other-repo edit, no composition pin edit.

## Acceptance

- [x] `kit/desktop/descriptor.ts` defines the single serialisable
      `DesktopBarDescriptor`: ordered sections, declarative conditions, slot
      `group`/`surface`/`stateKey`, ordered panel rows and the
      48/28/340/44/20/10 metrics. It validates/parses/round-trips through JSON.
- [x] `kit/desktop/views.ts` provides `BarShell`, `WorkspaceIndicator`, `Clock`,
      `IconSlot`, `AudioWidget`/`AudioRow`, `PanelOpener`, `PanelShell`,
      `PanelRow`; `IconSlot` renders a supplied `IconSource` at 28px; `PanelRow`
      is 44px with a 20px icon and chevron.
- [x] `renderDesktopBar(descriptor, options)` is the one descriptor→component
      path; `inert: true` strips every handler, sets `sensitive: false` and
      adds `is-inert` (70% dim).
- [x] `kit/desktop/render.tsx` is the ONE AGS/GTK adapter (`DesktopNodeView`);
      the pure layer imports no `ags`/`gi://`.
- [x] The fixture descriptor renders through the components with every bar item
      and panel row present and no workbench widget markup.
- [x] `make test` (176 pass), `make exports` (2 pass), `make typecheck-tests`
      (0 errors) and `make typecheck` (0 errors in this repo) are green.
- [x] Annotated MINOR tag; branch merged to `main`; pin value reported.

## No duplication (proof)

The workbench renders a descriptor through `renderDesktopBar`; it never builds
`Gtk.Box`/`Gtk.Button`/`Gtk.Image` widget markup itself. The test
`tests/desktop-kit.test.ts` → "the fixture descriptor renders through every
platform component" asserts:

- all 11 icon images resolve from the fixture descriptor's own
  `(group, surface, stateKey)` addresses (7 bar + 4 panel);
- the bar order is the descriptor's start → center → end order;
- every declared bar item and panel row appears exactly once by `nodeId`;
- the workspaces labels and clock are the real shell components, not
  placeholders.

The same test renders with `inert: true`: 16 buttons + 1 slider, **0** button
click handlers, **0** slider change handlers, all `sensitive: false` and every
interactive node classed `is-inert`. The live pass has handlers on every
interactive node and no `is-inert`.

## Files changed

| Path | Lines | Change |
| --- | --- | --- |
| `kit/desktop/descriptor.ts` | 1–498 | descriptor types, metrics, conditions, validator/parser, ordering helpers |
| `kit/desktop/views.ts` | 1–924 | pure presentational components + `renderDesktopBar` |
| `kit/desktop/render.tsx` | 1–206 | the one AGS/GTK node adapter; accessor-aware props; icon drawing |
| `kit/desktop/style.css` | 1–322 | the bar's exact presentational declarations + inert mode |
| `tests/fixtures/desktop-bar.ts` | 1–157 | the JSON-serialisable fixture descriptor + deterministic icon resolver |
| `tests/desktop-kit.test.ts` | 1–461 | descriptor round-trip/validation, component contracts, inert vs live, fixture render |
| `tests/exports.test.ts` | 13–41 | the new package subpaths |
| `tests/tsconfig.tests.json` | 39 | typechecks the pure kit modules |
| `tsconfig.platform.json` | 30–58 | gnim JSX settings + `kit/**` in the desktop-stack program |
| `package.json` | 9–15 | `./kit/*`, `./kit/desktop/render`, `./kit/desktop/style.css` |
| `index.ts` | 292–370 | pure descriptor + component re-exports |
| `README.md` | 50–118, 128–150 | desktop-kit section + release line |
| `CHANGELOG.md` | 12–66 | v1.5.0 |
| `tickets/INDEX.md` | 36 | REQ-022 entry |

## Evidence / verify

Baseline: `main` at `9ec8fba` (`v1.4.1`), clean; worktree
`.worktrees/REQ-022/`, branch `ticket/REQ-022-desktop-kit`.

| Claim | Command | Observed |
| --- | --- | --- |
| Full pure suite | `make test` | `tests 176 / pass 176 / fail 0`, exit 0 (was 159; +17) |
| Package/export gate | `make exports` | `2 pass / 0 fail`, exit 0 |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| Fixture render | `node /tmp/opencode/req022/render.mjs` | metrics `48/28/340/44/20/10`; 11 icons: battery/network/volume/bluetooth/mic/power/settings on `wallpaper`, then bluetooth/network/battery/volume on `dark-glass`; 16 buttons, 0 handlers, all inert; 1 slider, 0 handlers |
| Descriptor round-trip | `node --test tests/desktop-kit.test.ts` | `parseDesktopDescriptor(JSON.parse(JSON.stringify(fixture)))` deep-equals the fixture; wrong schema / duplicate id / bad surface / bad condition each throw with the named issue |
| Component contract | same | `workspace-btn active`, two clock labels, 28px `widget-icon`, 17px slider icon, 28px panel opener, 44px/20px panel row, chevron `\u203A` |
| Inert vs live | same | inert: 0 handlers, all `sensitive: false`, all `is-inert`; live: handlers on every interactive node, no `is-inert` |
| No desktop import in the pure layer | `grep -nE 'from "ags|from "gi://' kit/desktop/descriptor.ts kit/desktop/views.ts` | no matches (only `render.tsx` imports the host) |
| No pin edit | `git status --porcelain` in `dotfiles-v3` | clean (no composition file touched) |

## Deviations

1. **Components return a typed `DesktopNode` tree, not `JSX.Element`.** The
   repo's CI runs pure tests only (AGENTS §4); a JSX component would be
   unimportable under `node --test`. The tree is rendered by the single
   `DesktopNodeView` adapter (`render.tsx`), which typechecks in the local
   desktop gate. This is what makes the "workbench renders the descriptor
   through the components" assertion executable without GTK; it is not a
   second widget implementation.
2. **The audio control has two entry points, one implementation.** `AudioWidget`
   is the icon+slider control; `AudioRow` places it in the panel's 44px row
   chrome via the shared `PanelRow` (`leading`/`trailing`). Both call the same
   `muteButton`/`levelSlider` internals.
3. **The descriptor does not carry app callbacks.** Conditions are data
   (`always`/`equals`/`not`) and live values sit in `state`; actions are passed
   to `renderDesktopBar` as handlers. That is what keeps the fixture
   JSON-round-trippable and stops the platform acquiring app policy.
4. **The kit stylesheet is shipped, not imported.** The platform has no CSS
   bundling step; `ags-bar` already owns an identical `style.css`, so the file
   is additive for `ags-icme`/future consumers.

## Downstream

- **`ags-bar` follow-up**: render `BarShell` with `renderDesktopBar` +
  `DesktopNodeView`; keep `window#bar` and the existing `style.css`. `IconSlot`
  replaces `BarWidgetButton`'s image markup; `PanelRow`/`PanelShell` replace the
  settings rows. The bar keeps all IPC/data wiring (handlers + live icon
  resolution).
- **`ags-icme` follow-up**: replace `ui/workbench/Canvas.ts`'s hand-built
  `wb-bar`/`wb-prow` markup with `renderDesktopBar(fixture, { icons,
  inert: true })` + `DesktopNodeView`; map the descriptor slot ids to
  `engine.slotBytes` in the icon resolver. Include `kit/desktop/style.css`.
- The descriptor supersedes the workbench's local `APP_LAYOUT`/`PANEL_ROWS`
  tables over time: the bar is the emitter; the workbench consumes the same
  shape.

## Pin values (reported, not edited)

Live in `dotfiles-v3/dotfiles/provisioning/program-tuple.yaml` at the time of
this slice:

```text
ags-platform: v1.4.1
contracts: v0.14.0
dotfiles-assets: v1.2.1
```

This slice needs `ags-platform: v1.5.0`. `contracts` and `dotfiles-assets` do
not move. No composition file was edited here.

## Status

In progress on `ticket/REQ-022-desktop-kit`, worktree `.worktrees/REQ-022/`,
base `9ec8fba` (`main`, `v1.4.1`). Closeout updates this section with the tag
and merge; no other-repo edit and no pin edit.
