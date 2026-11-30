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

- [ ] `kit/desktop/panels/*` provides the shells (`PanelFrame`, `PanelHeader`,
  `PanelSection`, `PanelScroll`, `PanelFooter`), rows (`PanelRow` reuse,
  `DetailRow`, `SectionHeader`, `Divider`, `EmptyState`, `Hero`, `Disclosure`,
  `FooterRow`) and controls (`SliderControl`, `SwitchControl`, `SwitchRow`,
  `SegmentedControl`, `ActionButton`, `PathChip`, `IconToggle`,
  `CapabilityTile`), using the bar's class vocabulary and `style.css`.
- [ ] Every icon slot in a panel is declared `(group, surface, stateKey)`;
  `icon-toggle` also declares its `offStateKey`.
- [ ] `DesktopBarDescriptor.panels` carries each panel's id, family, role,
  trigger `nodeId`, parent, visibility condition, header, sections, rows,
  controls and footer. It validates and round-trips through JSON.
- [ ] `renderDesktopPanels(descriptor, options)` is the one descriptor→panel
  path; `inert: true` strips every handler, sets `sensitive: false` and adds
  `is-inert`.
- [ ] A fixture descriptor with all ten panels renders through the kit; each
  panel's nodes appear exactly once by `nodeId`; inert vs live is asserted.
- [ ] `make test`, `make exports`, `make typecheck-tests`, `make typecheck`
  green; annotated MINOR tag; pin value reported.

## Evidence / verify

Filled in on completion (see "Outcome").

## Deviations

Filled in on completion.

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

In progress on `ticket/REQ-151-desktop-panels`, worktree `.worktrees/REQ-151/`,
base `045e28d` (`main`, `v1.5.0`).
