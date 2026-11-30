---
id: REQ-151
title: "Desktop panels: every bar popup as a shared kit component + descriptor section"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-151/
branch: ticket/REQ-151-desktop-panels
---

# Desktop panels: every bar popup as a shared kit component + descriptor section

## Requirement

REQ-022 lifted the bar shell, the workspace/clock/icon/audio cells and ONE
settings row shell into `kit/desktop`. The Icon Workbench must render the REAL
desktop, not just the bar: every panel/popup the bar can open has to be the
same implementation the bar renders, with no copies and no app-depends-on-app
import. This ticket extends the shared kit with the panel layer and extends
`DesktopBarDescriptor` with the panel definitions the bar emits and the
workbench consumes.

Constraints, unchanged from REQ-022:

- no IPC and no app policy in the kit (`resources`, services, D-Bus, subprocess,
  launcher names and handlers stay in `ags-bar`);
- every icon call site is a declared `(group, surface, stateKey)` slot;
- the descriptor is JSON-serialisable (pure data + declarative conditions);
- `inert` mode removes every handler and dims the chrome; the bar renders the
  same components live;
- `ags-bar` is READ-ONLY here (source of visual truth); no composition pin edit.

## Panel inventory (bar source → kit component)

Enumerated from `/home/inumaki/Development/dotfiles/ags-bar` (read-only) at
`14a7bc7`.

| # | Bar surface | Bar source | Opened by (bar control) | Kit component |
| --- | --- | --- | --- | --- |
| 1 | Settings panel — main view (card stack) | `settings-panel/SettingsPanel.tsx`, `settings-panel/views/MainView.tsx`, `settings-panel/primitives.tsx`, `settings-panel/controls/{wifi,bluetooth,hyprmod,brightness,volume}.tsx` | `settings` bar item (`panel-opener`, target `settings-panel`) | `PanelFrame` + `PanelHeader`? no — settings main has no header; `PanelSection` (`card`/`tile`/`mini`), `CapabilityTile`, `ActionButton`, `SliderControl` |
| 2 | Settings panel — Wi-Fi page | `settings-panel/views/WifiView.tsx`, `settings-panel/views/SubviewHeader.tsx`, `components/wifi/WifiContent.tsx` | `panel-wifi` capability tile (row open) | `PanelHeader` (nav: back + title + switch), `PanelSection` list, `PanelRow`, `DetailRow`, `Disclosure`, `FooterRow`, `EmptyState` |
| 3 | Settings panel — Bluetooth page | `settings-panel/views/BluetoothView.tsx`, `settings-panel/views/SubviewHeader.tsx`, `components/bluetooth/BluetoothContent.tsx`, `components/bluetooth/BluetoothSections.tsx` | `panel-bluetooth` capability tile | same as #2 (nav header + list/detail/disclosure/footer) |
| 4 | Wi-Fi popup (352 px, bar-anchored) | `components/wifi/WifiPopup.tsx`, `components/wifi/WifiPanelContent.tsx` | `network` bar icon (`overlays.toggle("wifi")`) | `PanelFrame` (`wifi-panel`) + `PanelHeader` (`wifi-head`) + `Hero` + `SectionHeader` + `PanelRow` + `DetailRow` + `EmptyState` + `FooterRow` |
| 5 | Bluetooth popup (352 px) | `components/bluetooth/BluetoothPopup.tsx`, `components/bluetooth/BluetoothPanelContent.tsx`, `components/bluetooth/BluetoothSections.tsx` | `bluetooth` bar icon | `PanelFrame` (`bt-panel`) + `PanelHeader` (`bt-head`) + `SectionHeader` + `PanelRow` + `EmptyState` + `FooterRow` |
| 6 | Battery popup (312 px) | `components/battery/BatteryPopup.tsx`, `components/battery/BatteryContent.tsx` | `battery` bar icon | `PanelFrame` + `PanelHeader` (`settings-nav-header` + reading) + `Hero` (`battery-hero`) + `Segmented` (`battery-variant`) + `SectionHeader` + `FooterRow` |
| 7 | Sound panel (352 px popover) | `audio/AudioPopup.tsx`, `audio/ui/controls.tsx`, `audio/audio-panel.css` | `audio-output` icon (and `audio-mic` opens it) | `PanelFrame` (`audio-panel`) + `Hero` (`audio` variant) + `SectionHeader` (`audio-section-label`) + `SliderControl` + `Segmented` (deck tabs) + `Disclosure` (Input) |
| 8 | Now-playing dropdown (300 px) | `audio/TrayPopup.tsx` | `media-strip` bar item (app-content row) | `PanelFrame` (`audio-tray`) + `SectionHeader` (`audio-tray-caption`) + `PanelRow` (`audio-tray-player`) + `ActionButton` (`audio-tray-open`) |
| 9 | Sound panel — settings popover (280 px) | `audio/AudioPopup.tsx` (`SettingsContent`, `createSettingsPopover`) | `panel-audio:gear` control inside the sound panel | `PanelFrame` (`audio-settings`) + `SwitchRow` |
| 10 | Wi-Fi popup — speed-test settings | `components/wifi/WifiSpeedTestSettings.tsx` | `panel-wifi-popup:gear` control inside the Wi-Fi popup | `PanelFrame` + `SwitchRow` + `Segmented` (chips) |

Not bar-owned panels (documented, deliberately **not** modelled):

- **Power menu** — `bar/widgets/launchers.ts` `createPowerMenuBinding` runs
  `wlogout` (an external transient overlay); there is no bar-owned panel or
  popup source to lift.
- **Capture/recording panel** — the recording popover belongs to the capture
  process (`app.tsx` closes it through `captureClusterIpc.popoverClose()`,
  SPIKE-003 option B); the bar renders only the recording *slot*.
- **Hyprmod / btop / thunderbird** — launchers (`launchScopedApp`), not panels.
- Domain internals inside #4/#5/#7 (signal-bar ladders, speed-test grid,
  password entry, transport/seek/artwork) are content widgets, not panel
  chrome, rows or the enumerated controls; they stay app content and are out of
  scope for the kit (see Deviations).

## Acceptance

- [x] `kit/desktop/panels/*` provides the shells (`PanelFrame`, `PanelHeader`,
  `PanelSection`, `CapabilityTile`), rows (`PanelRow` reuse, `DetailRow`,
  `SectionHeader`, `Divider`, `EmptyState`, `Hero`, `DisclosureRow`,
  `FooterRow`) and controls (`SliderControl`, `SwitchControl`/`SwitchRow`,
  `SegmentedControl`, `ActionButton`, `PathChip`, `IconToggle`), using the bar's
  class vocabulary and `style.css`.
- [x] Every icon slot in a panel is declared `(group, surface, stateKey)`;
  `icon-toggle` also declares its `offStateKey`.
- [x] `DesktopBarDescriptor.panels` carries each panel's id, family, role,
  trigger `nodeId`, parent, visibility condition, header, sections, rows,
  controls and footer. It validates and round-trips through JSON.
- [x] `renderDesktopPanels(descriptor, options)` is the one descriptor→panel
  path; `inert: true` strips every handler, sets `sensitive: false` and adds
  `is-inert`.
- [x] A fixture descriptor with all ten panels renders through the kit; each
  panel's nodes appear exactly once by `nodeId`; inert vs live is asserted.
- [x] `make test`, `make exports`, `make typecheck-tests`, `make typecheck`
  green; annotated MINOR tag; pin value reported.

## Evidence / verify

Baseline: `main` at `045e28d` (`v1.5.0`), clean; worktree
`.worktrees/REQ-151/`, branch `ticket/REQ-151-desktop-panels`.

| Claim | Command | Observed |
| --- | --- | --- |
| Full pure suite | `make test` | `ℹ tests 192 / pass 192 / fail 0`, exit 0 (was 176; +16) |
| Package/export gate | `make exports` | `pass 2 / fail 0`, exit 0 |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| All ten panels render | `node /tmp/opencode/req151-render.mjs` | 10 panels (`settings/main`, `settings/page` ×2, `wifi`+`bluetooth`+`battery`+`audio`+`tray` popovers, 2 in-panel popovers), 37/37/36/61/45/33/39/20/10/28 nodes by panel |
| Unique node ids | same | `duplicateIdPanels: 0` |
| Inert vs live | same | inert: 31 images, 50 buttons, 7 switches, 4 sliders, **0** handlers, 131 `is-inert` classes; live: **61** handlers wired |
| Slot rendering | `node --test tests/desktop-panels.test.ts` | each panel's images equal its declared `group/stateKey@surface` list in order |
| Trigger integrity | same | every `trigger.nodeId` resolves to a fixture bar item, a rendered control, or a documented app-content row (`media-strip`/`tray`/`recording`) |
| No app policy/GTK/markup in the panel layer | same (`the kit is the only implementation`) | 4 `panels/*.ts` files, 0 matches for `ags`/`gi://`/`Gtk.`/services/launchers and 0 JSX |
| No pin edit | `git status --porcelain` in `dotfiles-v3` | clean (no composition file touched) |

## Deviations

1. **The tile's open region is a chrome-less button.** The bar's
   `CapabilityTile` attaches a `Gtk.GestureClick` to the whole box; the pure
   node vocabulary has no gesture node, so the kit renders the leading power
   `IconToggle` plus a chrome-less `.settings-tile-body` button holding
   title/sub/chevron. Same classes, same two hit regions, no nested buttons.
2. **Domain internals stay app content.** Signal-bar ladders, the speed-test
   grid/clock, the password entry, transport/seek/artwork and the mode glyph
   rail are content widgets, not panel chrome/rows/the enumerated controls.
   The kit models their containers and rows; the bar keeps those renderers.
3. **Two new node kinds.** `switch` and `scroll` were added to the one host
   adapter; the alternative (reusing a button for a switch or dropping the
   scrolled body) would have rendered different widgets than the bar.
4. **Panel visibility is applied to the frame.** A false `visibleWhen` mounts
   the panel body with `visible: false` rather than omitting it, so the
   workbench can inspect a hidden panel without losing its nodes. The
   descriptor remains the visibility source.
5. **`offStateKey` is a second declared state key, not a second slot object.**
   An `icon-toggle` shares group/surface between its on/off variants, exactly
   like the bar's `IconToggle(iconOn, iconOff)`.
6. **Header controls are a list.** The Wi-Fi popup's real header carries a
   switch **and** a gear, so `header.control` (single) plus `header.controls`
   (ordered) exist; both are validated and claimed as nodes.

## Outcome

Complete on `ticket/REQ-151-desktop-panels`, worktree `.worktrees/REQ-151/`,
base `045e28d` (`main`, `v1.5.0`). Annotated tag `v1.6.0`; merged fast-forward to
`main`. No other-repo edit and no pin edit.

### Files changed

| Path | Lines | Change |
| --- | --- | --- |
| `kit/desktop/descriptor.ts` | 192–437, 438, 489–523, 761–1130 | panel types, `panels` field, helpers, recursive validator |
| `kit/desktop/views.ts` | 105–121, 178–197, 254–268, 479–560, 790–825 | `switch`/`scroll` nodes, constructor exports, `LevelControl`, `SwitchControl` |
| `kit/desktop/render.tsx` | 20–35, 108, 218–272 | `switch`/`scroll` cases, `halign` |
| `kit/desktop/panels/shells.ts` | 1–535 | frame/header/section/tile shells |
| `kit/desktop/panels/rows.ts` | 1–401 | section/detail/divider/empty/hero/footer/disclosure rows |
| `kit/desktop/panels/controls.ts` | 1–391 | slider/switch/segmented/action/path-chip/icon-toggle |
| `kit/desktop/panels/render.ts` | 1–400 | `renderDesktopPanel(s)` |
| `kit/desktop/panels/index.ts` | 1–58 | the panel layer's one entry point |
| `kit/desktop/style.css` | 323–753 | panel-layer declarations |
| `tests/fixtures/desktop-panels.ts` | 1–892 | all ten panels |
| `tests/fixtures/desktop-bar.ts` | 12–30 | fixture carries `panels` + panel state |
| `tests/desktop-panels.test.ts` | 1–564 | the REQ-151 suite |
| `tests/exports.test.ts` | 13–45 | the new subpaths |
| `package.json` | 12–16 | `./kit/desktop/panels`, `./kit/desktop/panels/*` |
| `index.ts` | 292–430 | panel + descriptor re-exports |
| `README.md` | 50–135, 145 | panel layer + `v1.6.0` |
| `CHANGELOG.md` | 12–70 | `v1.6.0` |
| `tickets/INDEX.md` | 37 | REQ-151 entry |

## Pin values (reported, not edited)

Live in `dotfiles-v3/dotfiles/provisioning/program-tuple.yaml`:

```text
ags-platform: v1.5.0
contracts: v0.14.0
dotfiles-assets: v1.2.1
```

This slice needs `ags-platform: v1.6.0`. `contracts` and `dotfiles-assets` do
not move. No composition file was edited here.

## Downstream

- **`ags-bar` follow-up**: emit `panels` from `bar/kit-descriptor.ts` (the same
  table rows that feed `PANEL_LAYOUT_TABLE`) and render the popup bodies through
  `PanelFrame`/`PanelHeader`/`PanelSection` + `DesktopNodeView`, keeping every
  handler/service call in the bar. The gear popovers (#9, #10) become panel
  descriptors with an in-panel trigger.
- **`ags-icme` follow-up**: render every entry in `descriptor.panels` through
  `renderDesktopPanels(..., { inert: true })` so the workbench shows the real
  settings panel, Wi-Fi/Bluetooth/battery popups, sound panel and now-playing
  dropdown, with each icon slot mapped by `(group, surface, stateKey)` to
  `engine.slotBytes`.

## Status

Done (see Outcome) on `ticket/REQ-151-desktop-panels`, worktree
`.worktrees/REQ-151/`, base `045e28d` (`main`, `v1.5.0`).
