# Changelog

Notable changes to `ags-platform`. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Release identity is the annotated git tag. The package stays `private` and
`package.json` keeps the historical `version: "0.0.0"` (as it did for `v0.1.0`
and `v0.2.0`); consumers pin the tag, not the manifest field.

## [Unreleased]

## [1.9.2] - 2026-12-04

Patch release: an optional visual-place grouping on consumer slots. Ticket:
[`REQ-156`](./tickets/REQ-156-consumer-slot-spot/ticket.md).

### Added

- **`ConsumerSlot.spot?: string`** (and the slot reader). A visual spot can have
  several runtime modes — the bar's Network switches between `wifi`,
  `wifi-status` and `ethernet` — so slots that share a `spot` are modes of one
  visual place and the Consumers view can show one spot with modes. A slot
  without `spot` is its own place (keyed by its id). The value is shared, never
  unique; the reader accepts a non-empty string only and rejects `null`,
  numbers, booleans, objects and whitespace-only strings with a named error.
  `spot` is now an accepted slot key (the unknown-key refusal is unchanged for
  every other key).

### Tests

- Two new pure tests: three slots sharing `spot: "network"` are accepted and
  round-trip (with a fourth unspotted slot still its own place); `null`, a
  number, a boolean, an object, an empty string and a whitespace-only string are
  refused naming `"spot"`. The existing manifest fixtures and lints are
  unchanged.
- `make test exports typecheck-tests typecheck` green: 263 tests pass, exports
  gate 2/2, 0 pure-test type errors, 0 errors in the ags-platform tree.

## [1.9.1] - 2026-12-03

Patch release: one shared loader for the per-app consumer manifest, so every app
reads the runtime projection first and falls back to its bundled copy. Ticket:
[`REQ-155`](./tickets/REQ-155-consumer-runtime/ticket.md).

### Added

- **`ports/consumer-runtime.ts`** — the pure loader:
  `loadRuntimeConsumerManifest(data, bundled, id?)` validates the runtime
  projection with `readConsumerManifest` and returns
  `{ manifest, source: "runtime" }`; a missing or invalid runtime copy returns
  the validated bundled manifest with `source: "bundled"` and an `issue`, never
  throwing at the caller. `id`, when passed, must match on both sides. A broken
  bundled manifest still throws (there is no second fallback). The
  `RuntimeConsumerManifest` shape is exported.
- **`adapters/consumer-runtime.ts`** — the GLib binding:
  `runtimeConsumerManifestPath(id)` is
  `${GLib.get_user_data_dir()}/dotfiles/icon-consumers/<id>.json`;
  `loadRuntimeConsumerManifest(id, bundled)` reads/parses that file, delegates to
  the pure core, and warns ONCE per id when the file exists but is unusable. A
  missing file is normal and silent. No throw beyond a broken bundled manifest.
- Explicit `ags-platform/ports/consumer-runtime` and
  `ags-platform/adapters/consumer-runtime` subpaths in `package.json`, exports-gate
  coverage, and re-exports from `index.ts` (the pure core is exported there as
  `loadRuntimeConsumerManifestCore` because the app-facing adapter owns the
  unaliased name).

### Changed

- Nothing in the existing manifest contract or the bundled `icons.json` changed;
  this is an additive seam. The runtime file is where provisioning (and the
  bench) write a validated manifest; the app applies it on restart.

### Tests

- 9 new pure tests: runtime preferred, missing/invalid fallback with an issue,
  runtime id mismatch, bundled id mismatch, broken bundled manifest throws, an
  unused bundled copy is never validated, no-id authority, and a no-`gi://`/
  no-`ags` purity check.
- `make test exports typecheck-tests typecheck` green: 261 tests pass, exports
  gate 2/2, 0 pure-test type errors, 0 errors in the ags-platform tree.

## [1.9.0] - 2026-12-02

Minor release: the platform owns the typed per-app consumer manifest (doc 118
§4) and the vendored corpus moves to the `dotfiles-assets v1.5.0` family
projection. Ticket: [`REQ-154`](./tickets/REQ-154-consumer-manifest-v1/ticket.md).

### Added

- **`ports/consumer-manifest.ts`** — the typed contract the bar and the icon
  bench consume: `ConsumerManifest`, `ConsumerSlot` (exactly one of a registered
  `state` or a literal `variant`), `ConsumerPanel` with a resolving
  `trigger { slot, open }` and optional `parent`/`visibleWhen`, the standard
  `ConsumerElement` catalog (`row`, `icon`, `slider`, `switch`, `icon-toggle`,
  `button`, `disclosure`, `section-header`, `hero`, `segmented`, `empty`,
  `footer-row`) plus the bespoke `component`, and `ConsumerScript` for non-AGS
  file consumers. Icon-bearing elements bind inline (`group`/`surface` +
  `state`/`variant`) or by `slot` reference, never both.
- **`readConsumerManifest`** — version/id validation, one id namespace for
  slots/panels/elements, exactly-one state/variant, trigger and parent
  resolution (including cycles), the closed element catalog, and unknown-key
  refusal at every level.
- **`readConsumerRegistry` / `lintConsumerNames`** — the app's build-time
  `{states, values, conditions, actions}` artifact and the code-seam lint: a
  typo in a manifest name is a test failure, not a blank glyph.
- **`lintConsumerManifest`** — corpus lint: every slot/element group exists,
  serves the declared surface, declares the named style and literal variant;
  every script group/variant exists.
- Explicit `ags-platform/ports/consumer-manifest` subpath in `package.json`,
  re-exports from `index.ts`, and exports-gate coverage.

### Changed

- **`ports/icon-consumers.ts` is LEGACY.** The tool-side `icon-consumers.yaml`
  declaration stays available (and unchanged in behavior) for the deployed
  bench/engine until the migration, but is marked `@deprecated`; new consumers
  author `icon-consumer.yaml` and read it with `readConsumerManifest`.
- **`icons.json` refreshed to the `dotfiles-assets v1.5.0` projection.** The
  family corpus is 27 groups / 111 rows (was 132), every row at
  `<group>/<state>/<style>/icon.svg`, wifi is one family with `bare`/`badge`
  styles and `full`/`high`/`medium`/`low` states, and no row or group carries a
  `COLOR_FOREGROUND`/`COLOR_JOIN` ink pin. Byte-exact vendored copy: 28,173
  bytes, sha256 `fb91d5890e72ac1ed852445dba2526149ac7feb55827735128c66cc21506d76a`.
- Shipped-projection tests moved to the v1.5.0 inventory: derived group/row
  counts, the actual nine multi-surface families, canonical template paths,
  zero ink pins, and the wifi/bluetooth `surface_styles` maps. The schema_major
  2 gate is unchanged (v1 rejected, v3 rejected).

### Tests

- 17 new pure tests for the manifest/registry contract: a bar-shaped fixture
  (slots, panels, nested disclosure, slot-referencing row, scripts), every
  refusal case (duplicate ids, state+variant, missing trigger, unknown kind,
  unknown key, slot/inline mix, unresolved/cyclic parent, missing group, wrong
  surface, bad style, missing literal/script variant, missing registry name),
  the registry reader, and a no-`gi://`/no-`ags` purity check.
- `make test exports typecheck-tests typecheck` green: 252 tests pass, exports
  gate 2/2, 0 pure-test type errors, 0 errors in the ags-platform tree.

## [1.8.1] - 2026-12-01

Corrective release: a consumer category may declare its surface explicitly.
`context` and `surface` are orthogonal — the surface is WHERE the glyph is
painted (a property of the container); the context only supplies a default.
Ticket: [`BUG-005`](./tickets/BUG-005-consumer-category-surface-override/ticket.md).

### Fixed

- **`IconConsumerCategory` gains optional `surface?: IconSurface`.** The
  resolved surface is `category.surface ?? ICON_SURFACE_FOR_CONTEXT[context]`
  and that one value drives the declaration-level `surfaces` union cross-check,
  `lintIconConsumer` and `iconConsumerAllows`. The corpus's solid `ui` group
  (clipboard/wallpaper-selector windows) and dark-glass `wallpaper-progress`
  (notifications window) are now both expressible; the clipboard declaration is
  no longer rejected.
- The reader refuses an explicit surface that is not one of
  `wallpaper`/`dark-glass`/`solid`, or that the declaration's `surfaces` does
  not list (the same resolved-surface check).

### Added

- `iconConsumerCategorySurface(category)` — the resolved-surface helper, exported
  from `ports/icon-consumers.ts`, `index.ts` and the root package.

### Tests

- A `window` category whose group serves only `solid` fails with the default
  map (`dark-glass`) and passes with `surface: "solid"`; the `overlay` default
  still resolves to `solid`; the `surfaces` union and phantom checks use the
  resolved values; a bad explicit surface is refused; the bar/panel declaration
  (no `surface`) is unchanged.

### Why (evidence)

- The corpus's `ui` group is `surface: solid` and is painted by
  `ags-clipboard/ui/ItemCard.tsx:54-59` and
  `ags-wallpaper-selector/ui/OverlayWindow.tsx:101`; `wallpaper-progress` is
  `dark-glass` and is painted by `ags-notifications/ui/NotificationsWindow.tsx:94-412`.
  A single context→surface map cannot express both, and the old reader refused
  the clipboard declaration outright (`node /tmp/opencode/bug005/repro.ts`).

## [1.8.0] - 2026-12-01

Additive release: the runtime icon source. Every app resolves through the LIVE
manifest the runtime emits; the bundled projection is a gated fallback. Ticket:
[`REQ-153`](./tickets/REQ-153-runtime-icon-provider/ticket.md).

### Added

- **`ports/icon-provider.ts`** — `createManifestIconProvider(data, { dir,
  exists })` and `manifestArtifactName(data, group, surface, variant)`, ported
  from the bar's proven implementation. The factory runs the `readIconManifest`
  v2 gate and eager `readIconGroup` validation, answers the `IconProvider` port,
  and derives `<stem>@<surface>.svg` for multi-surface groups / the bare
  `<stem>.svg` for single-surface groups. PURE.
- **`ports/icon-runtime.ts`** — `createRuntimeIconProvider(options)`: builds the
  live provider from injected manifest bytes/existence, and returns the fallback
  with ONE warning (path + exact reason) when the manifest is missing,
  unreadable, invalid JSON or invalid. `resolveRuntimeIcon` /
  `resolveRuntimeVariant` run the one chain and the direct variant lookup;
  `iconWrongSurfaceWarning` is the shared wrong-surface text. PURE.
- **`adapters/icon-runtime.ts`** (subpath `ags-platform/adapters/icon-runtime`)
  — the GLib binding: `runtimeIconProvider(options?)` reads
  `$XDG_STATE_HOME/dotfiles/current/icons/icons.json` once per process and caches
  it (explicit options build fresh); `runtimeResolveIcon` /
  `runtimeResolveVariant` default to it; `RUNTIME_ICONS_DIR` /
  `RUNTIME_ICON_MANIFEST` name the artifact. A runtime icon re-render restarts
  AGS, which rebuilds the cache.
- **Tests**: `tests/icon-provider.test.ts` (surface names, bare single-surface
  names, `surface_styles` through the chain, wrong-surface refusal, eager
  validation/v2 gate) and `tests/icon-runtime.test.ts` (live build, default dir,
  missing/unreadable/invalid fallback + one warning, runtime resolve/variant,
  no `gi://`/`ags` import).

### Changed

- `adapters/icon.ts`'s `resolveIcon` now uses the shared
  `iconWrongSurfaceWarning` helper; the signature, export and message text are
  unchanged.
- `package.json` declares `./adapters/icon-runtime`; the exports gate asserts it
  resolves; `index.ts` re-exports the new API.

### Compatibility

- `registryProvider` and `resolveIcon` are unchanged in behaviour and still read
  only the bundled projection. There is no 2-arg `resolve`; the three apps that
  called it must move to `runtimeResolveIcon` / `runtimeResolveVariant`.

### Why

- Four apps (`notifications`, `clipboard`, `wallpaper-selector`,
  `capture-tool`) read the bundled `icons.json`, so a new corpus group was
  invisible until a platform release re-vendored the projection; `BUG-003` (207
  blanks) is that class. The live manifest is the source; the bundle is the
  pre-converge fallback.

## [1.7.1] - 2026-12-01

Corrective release: consumer icon-usage declarations are a **tool-side
artifact**, not part of `icons.json`. `v1.7.0` is superseded within the same
day; its tag and history stay as published. Ticket:
[`BUG-004`](./tickets/BUG-004-consumer-declaration-artifact-home/ticket.md).

### Fixed

- **`icons.json` restored byte-for-byte to the `v1.6.0` bytes**: the
  `schema_major 2` corpus projection, no `consumers` section
  (`sha256 4f58b9855cada5881560d645de78be6a33202670211b2b9614ca3d9f35a7a194`).
  `icons.json` has one producer and the engine enforces app/platform byte
  equality (AD-37), so app-owned declarations cannot live there.
- **The manifest gate is back to `v1.6.0`**: `ICON_MANIFEST_SCHEMA_VERSION = 2`,
  no `consumers` field or reader; a `schemaVersion: 3` manifest is rejected as a
  future version (`this consumer implements schema_major 2`).
- **The registry is back to its app-facing surface**: `getConsumers`,
  `getConsumer`, `hasConsumer`, `consumerAllows` and the import-time consumer
  lint are removed; the icon registry never reads a consumer declaration.
- **Tests**: the v3 fixture is deleted; the v2 gate tests and the shipped corpus
  projection test are restored; a dedicated
  `v3 is rejected: this consumer implements schema_major 2` test is added.

### Changed

- **`ports/icon-consumers.ts` is a standalone tool-side contract**: one consumer
  per declaration file (e.g. `icon-consumers.yaml` beside the consumer) plus a
  list document `{ "version": 1, "consumers": [ … ] }` read by
  `readIconConsumerList`. `lintIconConsumers` / `assertIconConsumers` accept
  either the by-id map or the list. The declaration shape (`version`/`id`/
  `surfaces`/`groups`/`categories`/`opens_from`), `ICON_SURFACE_FOR_CONTEXT`,
  the surface mapping and the per-category lint are unchanged from `v1.7.0`.

### Why (evidence)

- The engine asserts an app tag's `icons.json` byte-equals the pinned platform
  artifact:
  `dotfiles-v3/.dev/dotfiles-provision-v0.1.120/ansible/roles/ags_apps_units/tasks/_verify_unit.yml:65-76`
  and `roles/verify/tasks/_verify_standalone.yml:133-146` (AD-37). A declaration
  change in an app would break that gate until the platform vendored the bytes
  and released — a circular app→platform coupling.
- The bundled `icons.json` copies have no corpus-parity gate (`BUG-003` is the
  recorded consequence), so the platform cannot know an app's declarations.
- Consumers are read only by tooling (the icon workbench and engine gates), not
  by the app-facing resolution chain; the app bundle would carry data no app
  reads.

### Downstream (reported, not edited)

- **App repos** keep their declaration beside themselves (one
  `icon-consumers.yaml` per consumer); it never enters their `icons.json`.
- **`ags-icme` / engine gates** read and aggregate declarations with
  `readIconConsumerDeclaration` / `readIconConsumerList`, then lint with
  `lintIconConsumer` / `lintIconConsumers` against the manifest groups.
- **No runtime projection**: `schemaVersion` stays `2`; the runtime does not
  stamp a `consumers` section.

## [1.7.0] - 2026-12-01

> **Superseded by `v1.7.1`.** The declaration shape, surface map and lint are
> kept; the `icons.json.consumers` / `schemaVersion: 3` half was the wrong home
> (AD-37 byte equality) and was reverted in `BUG-004`. This entry is the honest
> record of what `v1.7.0` shipped.

Additive release: consumer icon-usage declarations. The platform now publishes
WHO paints which corpus group on which surface, so the runtime, the apps and the
icon workbench validate calls from one declared source instead of guessing.
Ticket: [`REQ-152`](./tickets/REQ-152-icon-consumer-declaration/ticket.md).

### Added

- **`ports/icon-consumers.ts` — `IconConsumerDeclaration` (`version: 1`)**:
  consumer `id`, the `surfaces` it paints, the flat `groups` list, and
  `categories` of `{ label, context, groups, opens_from? }`. `context` is a
  surface role (`bar`/`window`/`panel`/`card`/`cell`/`control`/`pill`/
  `overlay`); `opens_from` lists the consumer-local controls that open a
  panel/overlay category. `readIconConsumerDeclaration` validates and types the
  shape and cross-checks the flat group/surface unions against the categories.
- **The surface contract as data**: `ICON_SURFACE_FOR_CONTEXT` /
  `iconSurfaceForContext` map a context to the icon surface whose ink is baked
  into the artifact (`window`/`panel`/`card`/`cell`/`control`/`pill` ->
  `dark-glass`, `overlay` -> `solid`, `bar` -> `wallpaper`); `SKIN_SURFACE_ROLES`
  names the skin-owned subset.
- **The per-category surface lint**: `lintIconConsumer` / `lintIconConsumers` /
  `assertIconConsumers` refuse an undeclared group and a group whose `serves`
  omits the category's derived surface (a wallpaper-only group in a `panel`
  category fails). `iconConsumerAllows(declaration, group, surface)` answers the
  declared call site.
- **`icons.json.consumers`**: the bundled artifact carries the composition's
  known consumers (`bar`, `capture-tool`) as the pre-converge fallback.
- **Registry accessors**: `getConsumers()`, `getConsumer(id)`, `hasConsumer(id)`
  and `consumerAllows(id, group, surface)` expose the declarations read-only;
  the registry lints every consumer at import.
- **Tests**: `tests/icon-consumers.test.ts` and
  `tests/fixtures/icon-manifest-v3.json`, plus the manifest v3 gate, the v2
  refusal, the shipped-consumer lint and the surface-contract assertions.

### Changed

- **`ICON_MANIFEST_SCHEMA_VERSION` is `3`.** `icons.json` carries `consumers`
  beside `schemaVersion`; both are reserved top-level keys and are split off the
  group map. A `schemaVersion: 2` manifest (no consumer declarations) now throws
  `IconManifestError` at import, as does `1`, a version-less manifest and a
  future version.
- `index.ts` re-exports the consumer contract and the surface mapping.

### Downstream (reported, not edited)

- **App repos** own the canonical declaration (e.g. `bar`, `capture-tool`): one
  category per painting context, `context` instead of `surface`, `opens_from`
  for panels. The bundled `icons.json.consumers` is the fallback, not their
  source.
- **`dotfiles-runtime`** must project the app declarations into
  `icons.json.consumers` and stamp `schemaVersion: 3`; a v2 artifact is rejected
  by the platform gate at import.
- **`ags-icme`** can read `registry.getConsumers()` to nest the real consumer
  tree and validate each `(group, surface)` slot with `iconConsumerAllows`
  instead of deriving usage only from the emitted bar layout.

## [1.6.0] - 2026-11-30

Additive release: the desktop panel layer. Every panel/popup the bar can open is
now a shared kit component plus a descriptor section, so the Icon Workbench
renders the real settings panel and popups, not a copy. Ticket:
[`REQ-151`](./tickets/REQ-151-desktop-panels/ticket.md).

### Added

- **`DesktopBarDescriptor.panels`**: the full panel inventory. Each entry
  carries `id`, `title`, `family` (`settings`/`wifi`/`bluetooth`/`battery`/
  `audio`/`tray`), `role` (`main`/`page`/`popover`), the bar control that opens
  it (`trigger.nodeId` + `openStateKey`), `parent` for sub-pages/in-panel
  popovers, `width`, `keyboard`, `visibleWhen`, a `header` (title, subtitle,
  back, icon slot, trailing controls/reading) and ordered `sections` + `footer`.
  New element/control kinds: `section-header`, `detail`, `divider`, `empty`,
  `hero`, `disclosure`, `footer-row`, `slider`, `switch`, `segmented`, `button`,
  `path-chip`, `icon-toggle`. Every icon call site is a declared
  `(group, surface, stateKey)`; `icon-toggle` also declares `offStateKey`.
  `validateDesktopDescriptor` claims the panel ids too; `desktopPanels`,
  `desktopPanel`, `desktopPanelsForTrigger` and `desktopPanelElements` resolve it.
- **`kit/desktop/panels/`**: pure shells (`PanelFrame`, `PanelHeader`,
  `PanelSection`, `CapabilityTile`), rows (`DetailRow`, `SectionHeader`,
  `Divider`, `EmptyState`, `Hero`, `DisclosureRow`, `FooterRow`) and controls
  (`SliderControl`, `SwitchRow`, `SegmentedControl`, `ActionButton`,
  `PathChip`, `IconToggle`), plus `renderDesktopPanel`/`renderDesktopPanels` —
  the one descriptor→panel path. Markup/classes are the bar's
  (`.settings-*`, `.wifi-head`, `.bt-head`, `.battery-*`, `.audio-*`).
- **`views.ts`**: `LevelControl` (the one glyph+slider control;
  `AudioWidget`/`SliderControl` route through it) and `SwitchControl`.
- **`render.tsx`**: the `switch` and `scroll` node kinds, so the one host adapter
  renders the panel switches and scrolled bodies too.
- **`style.css`**: the panel-layer declarations lifted from
  `ags-bar/style.css`/`ags-bar/audio/audio-panel.css`, plus the kit's
  `.desktop-path-chip`.
- **Tests**: `tests/fixtures/desktop-panels.ts` (all ten panels) and
  `tests/desktop-panels.test.ts` (round-trip/validation, per-panel unique
  `nodeId`s, trigger resolution, declared-slot rendering, inert vs live,
  declarative visibility, and the pure/app-free/no-markup gate).

### Changed

- `package.json` exports `./kit/desktop/panels` and `./kit/desktop/panels/*`.
- `index.ts` re-exports the panel layer and the new descriptor types.

### Not modelled

The power menu (`wlogout`) and the capture/recording popover are not
bar-owned panels, and the launcher apps are not panels; see the ticket's
inventory for why.

## [1.5.0] - 2026-11-30

Additive release: the shared desktop kit. One typed bar descriptor plus the
presentational bar/panel widgets, consumed by both `ags-bar` (live) and the
`ags-icme` icon workbench (inert). Ticket:
[`REQ-022`](./tickets/REQ-022-desktop-kit/ticket.md).

### Added

- **`kit/desktop/descriptor.ts` — `DesktopBarDescriptor`**: the single
  serialisable layout contract (ordered `start`/`center`/`end` sections,
  declarative `visibleWhen` conditions, each slot's
  `group`/`surface`/`stateKey`, ordered panel rows, and the
  48/28/340/44/20/10 metrics). `validateDesktopDescriptor` /
  `parseDesktopDescriptor` gate shape, duplicate ids, surfaces and conditions;
  `desktopMetrics`, `desktopBarItems` and `isDesktopItemVisible` resolve it.
- **`kit/desktop/views.ts` — the presentational components**:
  `BarShell`, `WorkspaceIndicator`, `Clock`, `IconSlot` (a supplied
  `IconSource` at 28px), `AudioWidget`/`AudioRow` (volume icon + level slider),
  `PanelOpener`, `PanelShell`, `PanelRow` (44px row, 20px icon, chevron). They
  are PURE: each returns a typed `DesktopNode` tree, so their shape and the
  inert/live contract run on a stock runner.
- **`renderDesktopBar(descriptor, options)`**: the one path from a descriptor to
  the component tree. The workbench passes a fixture + `inert: true` (no
  handlers, `sensitive: false`, `is-inert`/70% dim); the bar passes live icon
  resolution and handlers.
- **`kit/desktop/render.tsx` — `DesktopNodeView`**: the ONE AGS/GTK host
  adapter; it maps the tree onto the bar's real widgets/classes and keeps static
  props static while wrapping accessors in `createComputed`. Also exported via
  `ags-platform/kit/desktop/render`.
- **`kit/desktop/style.css`**: the bar's exact presentational declarations
  (shell, widgets, workspace indicator, clock, settings surface/rows, slider,
  chevron, inert opacity) for consumers that do not ship `ags-bar/style.css`.
- Package exports `./kit/*`, `./kit/desktop/render` and
  `./kit/desktop/style.css`; the pure components + descriptor are also
  re-exported from the package root.

### Changed

- `tsconfig.platform.json` now typechecks `kit/**` and carries the gnim JSX
  settings; `tests/tsconfig.tests.json` includes the pure kit modules.
- The desktop-stack typecheck remains a local gate (AGENTS §4); CI keeps
  `make test` / `make exports` / `make typecheck-tests`.

### Downstream

- `ags-bar`: replace the hand-written centerbox/panel rows with `BarShell` +
  `renderDesktopBar` + `DesktopNodeView`; the existing `style.css` selectors are
  unchanged.
- `ags-icme` (icon workbench): render the fixture descriptor through
  `renderDesktopBar(..., { inert: true })` and mount `DesktopNodeView`; no
  widget markup in the workbench.
- Program tuple: `ags-platform` moves `v1.4.1 -> v1.5.0`. `contracts` and
  `dotfiles-assets` do not move for this slice.

## [1.4.1] - 2026-11-29

Correctness release: the bundled `icons.json` fallback is refreshed to the
`dotfiles-assets v1.2.0` corpus. `schemaVersion` stays `2`; no API change.
Ticket: [`BUG-003`](./tickets/BUG-003-stale-icon-manifest-projection/ticket.md).

### Fixed

- **`icons.json` regenerated from `dotfiles-assets v1.2.0`**: `brightness`,
  `media-controls`, `media-transport` and `media-transport-panel` now declare
  `serves: [wallpaper, dark-glass]` (their real paint surfaces), and the two
  `bluetooth` badge rows drop their per-row `dark-glass` override (the badge row
  is served on every group surface; `surface_styles` selects the drawing). The
  projection and byte format are unchanged
  (`json.dumps(indent=2, sort_keys=True)` + newline): 23 groups / 132 rows.
- The bundled manifest is the pre-converge fallback before the runtime-emitted
  manifest exists. With the stale `v1.1.0` projection, a `brightness` ref on
  `dark-glass` and every media ref on `wallpaper` blanked with `wrong-surface`.
  Both surfaces now resolve to `<stem>@<surface>.svg`; every previously-valid
  resolution still resolves, and `solid` still blanks.

### Downstream

- Consumers re-pin `ags-platform` to `v1.4.1`; the bar's committed `icons.json`
  copy must be refreshed to the byte-identical artifact (sha256 in the ticket).
- The corpus pin must be `dotfiles-assets: v1.2.0`, and the runtime producer
  must carry `serves` (and stop narrowing the bluetooth badge rows).

## [1.4.0] - 2026-11-29

Per-surface icon styles for the `dotfiles-assets v1.1.0` corpus. `schemaVersion`
stays `2` (the field is additive). Ticket:
[`REQ-150`](./tickets/REQ-150-icon-surface-styles/ticket.md).

### Added

- **`surface_styles` in the manifest gate** (`ports/icon-manifest.ts`): the
  optional per-group `surface -> declared style` map the corpus introduced for
  "one category, several drawings". A group must declare `styles`; every key
  must be a surface the group serves; every value must be a declared style.
  A styles-less group carrying the map, an unknown/unserved surface key, and an
  undeclared style value each throw `IconManifestError` naming the group. The
  row `state`/`style` fields are validated too (a styled group's rows declare a
  declared style).
- **`iconStyleForSurface(group, surface)`** - the corpus resolution step, pure:
  `surface_styles[surface] ?? styles[0]`, or `undefined` for an unstyled group.
- **`iconRowForSurface(group, base, surface)`** - the row for `base`'s state in
  the style the surface selects. Exported from `./ports/icon-source`,
  `./adapters/icon` and the package root.
- `bluetooth` now renders both of its drawings from ONE category: the rune rows
  (`styles: [rune, badge]`, `surface_styles: {wallpaper: rune,
  dark-glass: badge}`) on the bar and the badge rows on the dark-glass panel.

### Changed

- The one chain now resolves `state key -> bar_mappings.states -> state -> the
  (state, style) row -> artifact`, where `style = surface_styles[surface] ??
  styles[0]` when the group declares styles. `bar_mappings.states` is
  untouched: it still names the default-style row, and the surface picks the
  drawing. A direct `iconByVariant` ref on a styled group takes the same step
  (its row's state on the surface's style).
- **`icons.json`** regenerated from the pinned `dotfiles-assets v1.1.0` corpus:
  `schemaVersion: 2`, 132 rows (130 + the two bluetooth badge rows), with
  `styles`/`surface_styles` and per-row `state`/`style` carried; byte format
  unchanged (`json.dumps(indent=2, sort_keys=True)` + newline).

### Unchanged

- Wrong-surface requests still blank with reason `wrong-surface` and never use
  the ref fallback; a multi-surface group still derives
  `<stem>@<surface>.svg`; single-surface groups keep the unprefixed name; and
  `IconRef` carries no new field (the surface was already part of the address).

## [1.3.0] - 2026-11-29

Surface-aware icon chain for the `schema_major 2` icon corpus. Slice 5 of the
`dotfiles-v3` OpenSpec change `add-icon-workbench` (design §3/§8, tasks §5).
Ticket: [`REQ-149`](./tickets/REQ-149-icon-surface-chain/ticket.md).

### Added

- **`IconRef.surface`**, one of `wallpaper` · `dark-glass` · `solid`
  (`ICON_SURFACES`). The one chain is now
  `(group, surface, state key) -> bar_mappings.states -> variant -> artifact`;
  `iconByStateKey(group, surface, key)` and
  `iconByVariant(group, surface, fn)` declare where the icon sits.
- **`explainIconSource`** — the chain's full outcome (`ok`, `source`, `key`, and
  on a blank a `reason`: `no-state-key` · `group-unknown` · `variant-unknown` ·
  `wrong-surface` · `no-artifact`). `resolveIconSource` stays as the source-only
  shim.
- **`ports/icon-manifest.ts`** — the gate (`ICON_MANIFEST_SCHEMA_VERSION`,
  `IconManifestError`, `readIconManifest`, `readIconGroup`) and the group view
  the chain validates against (`surface`/`serves`/`variants`, including a
  variant-level `surface` override for self-painted art).
- Surface chain tests (`tests/icon-source.test.ts`) and gate tests
  (`tests/icon-manifest.test.ts`) with `schemaVersion: 2` fixtures; the shipped
  `icons.json` is asserted to be the `schema_major 2` projection.

### Changed

- **Artifact naming**: a multi-surface group (`serves` > 1) resolves
  `<output stem>@<surface>.svg`; a single-surface group keeps today's unprefixed
  name, so external consumers (wlogout's CSS) never move. A stem that already
  carries the surface suffix is not suffixed twice.
- **`icons.json`** regenerated from the pinned `dotfiles-assets v1.0.0` corpus:
  `schemaVersion: 2`, per-group `surface`/`serves`, 130 rows (the 12 `system-*`
  duplicates retire - the surface dimension replaces them), `OPACITY_*` params
  carried on the rows.
- `IconProvider` now carries `group(group)` (declared surfaces/variants) and
  `resolve(group, surface, variant)`; the registry validates the surface before
  it reads a path, so an old-style "resolve the default surface" provider cannot
  leak the wrong ink.

### Fixed

- A wrong-surface request (a panel asking for the wallpaper ink by key) blanks
  with reason `wrong-surface` and `resolveIcon` warns; it no longer silently
  paints the only artifact the group has.
- A `schemaVersion: 1` (or version-less) manifest throws
  `IconManifestError` at import, naming the version and the required
  `schema_major 2`, instead of being read as a group map.

### Downstream

- The manifest producer (`dotfiles-runtime`, slice 6) must carry `surface` and
  `serves` per group; `dotfiles-v3/scripts/sync-icons-manifest.py` currently
  copies only `variants`/`color_mappings`/`bar_mappings` and would drop them.
- Consumers (`ags-bar`, slice 7) migrate their call sites from `system-*`
  variant names to surface refs.

## [1.2.0] - 2026-11-12

Icon registry manifest for the sound-panel round two. Regenerated from the
pinned assets corpus (v0.21.0).

### Added

- `media-controls` group: shuffle, shuffle-active, repeat, repeat-once and
  repeat-off variants on the dark-glass surface (inactive `on_surface`, active
  `primary`, active/off shape semantics).
- `settings-panel.settings`: the Output gear on `on_surface`.
- Updated semantic role mappings from the current assets group map.


## [1.1.0] - 2026-11-11

Required `surface.window` outer/toplevel role for contracts `v0.12.0`. Ticket:
[`REQ-020`](./tickets/REQ-020-surface-window-role/ticket.md).

### Added

- **`surface.window` in the embedded appearance schema.** The resolved token
  document now requires the six surface roles `window`, `panel`, `card`, `cell`,
  `control` and `pill`. `window` has exactly `bg` (paint), `border` (border
  paint), `border-width`, `radius` and `padding` (non-negative numbers),
  `shadow`, `blur` and `opacity`.
- **`opacity` token kind.** `surface.window.opacity` is a unitless finite JSON
  number in the inclusive `[0, 1]` range. Strings (including `"94%"`), null,
  non-finite numbers, negatives and values above `1` fail. It is never derived
  from an `alpha()` paint and is not a length.
- Fixture and tests cover the valid eight-token window group, a missing group,
  a missing token, an extra token, opacity bounds/type, the other seven token
  kinds, a complete `mode.dark`/`mode.light` surface override, and a contracts
  `v0.12.0` generation manifest plus six-role token document.

### Changed

- The token-model version stays **`2`** and the generation manifest stays
  `version: 3`, exactly as contracts `v0.12.0` shipped. `APPEARANCE_VERSION`
  remains `2`; the `= 3` proposal in `dotfiles-v3/docs/113` is superseded.
- `surface.panel`, `surface.card`, `surface.control`, `surface.cell` and
  `surface.pill` keep their existing kinds, required tokens and closed-object
  rules. There is no `surface.window` ↔ `surface.panel` alias or fallback.
- `value(path, fallback)`, the generation apply/ack API and the provider sink
  are unchanged, so app code stays API-compatible.

### Downstream audit

- No runtime, assets, provisioning, composition, app or live-state code was
  changed in this repo. Runtime (`dotfiles-runtime`) must still emit the window
  group in every resolved token document; assets must still author it; and the
  composition pin must move to `v1.1.0` before apps consume a window-bearing
  generation. Apps that only call `value(...)` need no code change, but their
  platform pins need a parity wave (re-pin + gates), not an API migration.

### Release

- Annotated tag `v1.1.0` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: `make gates`.

## [1.0.1] - 2026-11-07

Appearance CSS validation patch: the v3 live refresh no longer mistakes a CSS
ID selector for a hex colour. Ticket:
[`BUG-002`](./tickets/BUG-002-appearance-css-hex-validation/ticket.md).

### Fixed

- **`validateAppearanceCss` detects hex colour literals, not every `#`.**
  The composed-sheet check used the token-value rule (`/#/`) after stripping
  `@define-color` declarations, so the valid selector
  `window#notifications-window` in the generated `ags-notifications.css` was
  reported as `literal hex is not allowed` and the live
  `appearance-refresh` failed. The CSS check now matches only 3/4/6/8-digit
  CSS hex values with token boundaries, ignores `url(#fragment)` references and
  masks selector preludes. The `@define-color <role> <value>;` exemption and the
  transition, structure/variant and empty-sheet checks are unchanged.
- Token values keep the strict any-`#` prohibition; `HEX_COLOR = /#/` is still
  used for `parseAppearanceJson` paint/ink values. No app or runtime code
  changed.

### Tests

- `tests/appearance.test.ts` accepts `window#notifications-window`, `.x#id`,
  `.x#not-an-id` and `url(#gradient)`/`url(#abcdef)`; rejects `#fff`,
  `#ffffff`, `#ffffffff`, `#1234` and uppercase `#ABC` outside
  `@define-color`; confirms a leading palette block is still exempt; and keeps
  rejecting `#not-an-id` in token values.
- `tests/fixtures/ags-notifications.css` is the generated notifications sheet
  copied without host paths (125 `@define-color` lines plus the window ID
  selector) and validates in the regression test.

### Release

- Annotated tag `v1.0.1` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: `make gates` (`test` 131 pass, `exports` 2 pass, `typecheck-tests`
  0 errors, local `typecheck` 0 in-tree errors with 7 tolerated
  `/usr/share/ags/js` errors) is green.

## [1.0.0] - 2026-11-06

Generations v3: state-only appearance consumption and generation-bound
apply/ack for contracts `v0.8.0`. Ticket:
[`REQ-019`](./tickets/REQ-019-generations-v3/ticket.md).

### Added

- **`ports/appearance.ts` v3 state plane.** `parseGenerationManifest` verifies
  `version: 3`, a lowercase 64-hex `generationHash`,
  `appearance.tokensPath = "appearance/tokens.json"` and unique
  `appearance.targets` whose paths are exactly
  `appearance/<configDir>.css`. `generationAppearanceTarget` fails closed for a
  generation that does not publish the consumer's `configDir`.
  `resolveAppearancePaths(configDir, stateHome)` returns only
  `state/dotfiles/current`, its `manifest.json`, `generations/` and the
  current appearance/token paths.
- **`applyGeneration(genHash)` and `apply(genHash?)`.** The core prefers the
  immutable `generations/<genHash>/...` tree; a `current` fallback verifies
  `manifest.generationHash` before and after the artifact read. A stale
  pointer, missing generation, corrupt generation manifest or hash mismatch
  installs nothing and returns `deferred`/`failed` with the requested hash.
  `appliedHash()` exposes the exact installed generation and repeated
  requests for one generation install exactly one provider.
- **`createAppearanceRefreshHandler` v3.** Implements
  `["appearance-refresh", "<genHash>"]` and answers only
  `{"applied":"<genHash>"}`,
  `{"deferred":"reason","genHash":"<genHash>"}` or
  `{"failed":"reason","retryable":bool,"genHash":"<genHash>"}`. Malformed
  requests, old `palette-refresh` commands and returned `{"ok":true}` work
  results are rejected; in-flight requests answer `deferred:"busy"`.
- `APPEARANCE_MANIFEST_PATH` and `APPEARANCE_GENERATIONS_PATH` constants;
  `APPEARANCE_WATCH_POINTER` is now `dotfiles/current`.

### Changed

- **State-only reads.** `createAppearance({ configDir })` reads
  `current/manifest.json`, `current/appearance/<configDir>.css` and
  `current/appearance/tokens.json`. The
  `$XDG_CONFIG_HOME/<configDir>/appearance.css` convenience link and all v1/v2
  skin paths are no longer read by the Appearance consumer.
- **One watched hop.** The adapter monitors
  `$XDG_STATE_HOME/dotfiles/current` with
  `Gio.FileMonitorFlags.WATCH_MOVES` and a 50 ms debounce; monitors/providers
  remain module-scoped. `current/appearance` is no longer a watch proxy.
- **One provider per generation.** The composed sheet remains verbatim at
  USER priority 800 with add-before-remove, but idempotence is keyed by
  `genHash` instead of CSS bytes, so a generation is applied once.
- `ports/app-conformance.ts` accepts the v3 `appearance-refresh` command/helper
  and keeps the deprecated `palette-refresh` names for the migration window.
- `README.md` leads with Generations v3 and the v3 refresh protocol.

### Deprecated

- `createPaletteRefreshHandler` and `PALETTE_REFRESH_COMMAND` remain exported
  for the v2 app migration. The v3 handler does not use them and does not
  accept their `{"ok":true}` result. The v1 `theme`/`skin` aliases remain
  unchanged.

### Tests

- New `tests/appearance-v3.test.ts` covers manifest verification, state-only
  path resolution, direct generation-path apply, v3 token reads, stale pointer
  → deferred, hash-mismatch never applied, pointer move during read, exactly
  one apply per generation, watch `current` only, missing-generation fallback,
  the v3 handler ack/deferred/failed/invalid-work/in-flight cases and no
  config-home read.
- `tests/appearance.test.ts` keeps the v2 token/CSS vocabulary and sink tests
  and now pins the state-only adapter/path contract.

### Release

- Annotated tag `v1.0.0` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: targeted appearance suites, `make test` (128 pass), `make exports`
  (2 pass), `make typecheck-tests` (0 errors) and local `make typecheck`
  (0 in-tree errors; 7 tolerated `/usr/share/ags/js` errors) are green.

## [0.9.1] - 2026-11-06

REQ-018: accept theme-producer v0.6.0 palette mode metadata without degrading
the Theme provider. Ticket:
[`REQ-018`](./tickets/REQ-018-palette-mode-metadata/ticket.md).

### Fixed

- **`parsePaletteYaml` no longer mistakes `mode` for a role.** theme-producer
  v0.6.0 emits a top-level `mode: "dark"` / `mode: "light"` scalar in every
  generated `colors.yaml`; the parser previously threw
  `PaletteParseError … role "mode" has invalid value "dark"`, so
  `theme.apply()` degraded to legacy CSS and `theme.palette()` failed.
- The runtime-recognized aliases are tolerated while staying out of the role
  map: `scheme`, `appearance` and `variant` as strings, and `is_dark`/`dark`
  as booleans. Mode resolution follows the runtime precedence
  (`mode`, `scheme`, `appearance`, `variant`, then `is_dark`, `dark`).
- Metadata is never projected as `@define-color`; theme provider composition
  and priority are unchanged. Unknown top-level keys still fail, role values
  are still validated as palette hex, and the legacy `colors:` list still
  parses as a skipped block.

### Added

- `Palette.mode?: "dark" | "light"` exposes the resolved metadata mode when
  the artifact carries one; older artifacts leave it undefined. The
  `PaletteMode` type is exported from the package root.

### Tests

- `tests/palette.test.ts` parses the real-shaped mode-bearing fixture (roles +
  legacy `colors:`), a light artifact, every alias and the runtime precedence,
  an arbitrary alias string, invalid mode/boolean metadata, an unknown
  top-level scalar, and unchanged role-hex rejection.
- `tests/theme-provider.test.ts` composes a `mode`-bearing palette through
  `theme.apply()` and asserts the metadata never becomes a role define, while
  `palette()` exposes `mode` before and after a refresh.

### Release

- Annotated tag `v0.9.1` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: targeted parser/provider suites (19 pass), `make test` (113 pass),
  `make exports` (2 pass), `make typecheck-tests` (0 errors) and the local
  `make typecheck` (0 in-tree errors; 7 tolerated `/usr/share/ags/js` errors)
  all green.

## [0.9.0] - 2026-11-06

REQ-017: unified Appearance consumer for contracts `v0.7.0`. One provider,
one monitor on `current/appearance`, one whole-appearance apply. The v1
`theme`/`skin`/`skinValue` exports remain as deprecated aliases for one
release. Ticket: [`REQ-017`](./tickets/REQ-017-appearance-adapter/ticket.md).

### Added

- **`ports/appearance.ts`** (pure): the `appearance.v2` token
  types/parser (`version: 2` + `surface`/`state`/`type`/`ink`/`layout`,
  optional `mode.dark`/`mode.light` group overrides), `appearanceValue` /
  `readAppearanceToken`, composed-CSS validation, a replacing sink at USER
  priority (800) and the `createAppearance` core with `apply()`, `tokens()`,
  `subscribe()` and `value(path, fallback)`.
- **`adapters/appearance.ts`**: `createAppearance({ configDir })` watches ONLY
  `$XDG_STATE_HOME/dotfiles/current/appearance` with
  `Gio.FileMonitorFlags.WATCH_MOVES` and a 50 ms debounce, reads
  `$XDG_CONFIG_HOME/<configDir>/appearance.css` +
  `current/appearance/tokens.json`, and installs the composed sheet verbatim
  as one last-installed provider. Monitors/providers are module-scoped.
- **`createAppearanceRefreshHandler(appearance, work?)`**: keeps the
  `palette-refresh` transport but always re-applies the whole appearance
  before app-owned derived work. Idempotent by appearance hash, one JSON
  response.
- Pure `adapters/appearance-scope.ts` carries the per-`configDir` path
  resolution so the stock `node --test` runner exercises it without GTK/GLib.
- `index.ts` explicitly re-exports the Appearance port, adapter, refresh
  helper and types.

### Changed

- One apply per generation: identical CSS + token content (the atomic repoint
  plus convenience-link creation) is coalesced, so a generation never installs
  twice. Missing artifacts are a no-op; malformed artifacts keep the previous
  provider and report through `onError`.
- `README.md` leads with Appearance; the Theme and Skin sections are marked
  deprecated aliases.

### Deprecated

- `theme`, `skin`, `skinValue`, `createAppSkin` and `createAppSkinValue`
  remain exported and behave unchanged for one release. New code uses
  `createAppearance`/`appearance` and the v2 token paths.

### Tests

- `tests/appearance.test.ts` (14 tests) pins the watched
  `current/appearance` path, one apply per rename generation, verbatim CSS at
  800 with add-before-remove, v2 token parse/lookup/fallback, mode overrides,
  the refresh contract, missing/malformed fallback and
  structure/hex/transition rejection. The existing Skin suite (26 tests) is
  untouched.

### Release

- Annotated tag `v0.9.0` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: `node --test tests/skin.test.ts tests/appearance.test.ts` (40 pass),
  `make test` (111 pass), `make exports` (2 pass), `make typecheck-tests`
  (0 errors) and the local `make typecheck` (0 in-tree errors) all green.

## [0.8.0] - 2026-11-05

REQ-016: app-scoped Skin instances. Every AGS app reads its own
`$XDG_CONFIG_HOME/<configDir>/skin.css` while sharing the one token map.
Ticket: [`REQ-016`](./tickets/REQ-016-skin-app-scope/ticket.md).

### Added

- **`createAppSkin({ configDir, ...overrides })`** in `adapters/skin.ts`.
  Resolves `$XDG_CONFIG_HOME/<configDir>/skin.css` and keeps the shared
  `$XDG_STATE_HOME/dotfiles/current/skin.json` plus the unchanged palette
  artifacts. Sink, watcher, composition, USER priority (800) and failure
  semantics are the same as the bar's. Each instance owns its provider sink and
  monitors; `configDir` is an input, not a platform app list.
- **`createAppSkinValue(skin, key, fallback)`** binds the reactive accessor to
  an app-scoped instance. `skinValue(key, fallback)` keeps its existing
  signature for the bar.
- Pure `adapters/skin-scope.ts` carries the per-`configDir` path resolution so
  the stock `node --test` runner exercises it without GTK/GLib.
- `index.ts` explicitly re-exports `createAppSkin`, `createAppSkinValue` and
  `AppSkinOptions`.

### Changed

- The default `skin` singleton is now exactly
  `createAppSkin({ configDir: "ags" })`; the bar's behavior and imports are
  unchanged.

### Tests

- `tests/skin.test.ts` grows to 26 tests: per-configDir path resolution (one
  shared `skin.json`), two instances with separate providers and monitors, the
  `ags` default, missing-artifact no-op, USER priority and palette-block
  composition on an app-scoped instance.

### Release

- Annotated tag `v0.8.0` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: `make test` (97 pass), `make exports` (2 pass),
  `make typecheck-tests` (0 errors) and the local `make typecheck`
  (0 in-tree errors) all green.

## [0.7.0] - 2026-11-05

REQ-015: correct Skin token validation against the frozen contracts v0.6.0
vocabulary. Ticket:
[`REQ-015`](./tickets/REQ-015-skin-token-validation/ticket.md).

### Fixed

- **Real skins no longer fail validation.** `parseSkinJson` validated every
  `surface.*` and `ink.*` value as a bare `@role`, so it rejected the resolved
  built-ins: `alpha(@surface, 0.94)` paint,
  `color-mix(in srgb, @outline 60%, transparent)`, `shadow: "none"`,
  `blur: "none"`, `ink-dim: "alpha(@on_surface, 0.62)"` and `ink-over: "auto"`.
  Values are now validated by their canonical per-token kind (number / paint /
  shadow / blur / ink / auto / cell-pad / font).
- **`shape.hairline-w`** is accepted as a unitless finite non-negative number.
  The three built-in resolved fixtures (`glass`, `flat`, `paper`) now carry the
  full 24-token vocabulary.
- **Unknown tokens are rejected.** The canonical vocabulary is closed; an
  unknown name such as `shape.radius` or an app-additive layout token no longer
  passes as a generic number.
- **Wrong value kinds are rejected:** numeric length strings (`"12px"` or
  `"312"` where a number is required), a bare hex or arbitrary string as paint,
  an out-of-range `alpha()`, a malformed `color-mix()`, bad `blur`, a bad
  `cell-pad`, `ink-over: "manual"`, and a shadow containing hex.

### Changed

- `isRoleExpression` / `validateRoleExpression` now accept both `@role` and
  `alpha(@role, 0..1)`, matching the ink grammar. All other exported Skin
  symbols and their call signatures are unchanged.
- `ports/skin.ts` and `SKIN_TOKEN_GROUPS` document the per-token v0.6.0
  vocabulary and value grammar. README carries the real resolved `glass`
  document instead of the old synthetic `"12px"` example.

### Tests

- `tests/skin.test.ts` grows to 21 tests, including hard-coded resolved
  fixtures for all three built-ins (`tests/fixtures/skins.ts`, source manifest
  names and contract tag recorded there; no cross-repo import) and negative
  cases for every rejected value kind above.

### Release

- Annotated tag `v0.7.0` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: `make test` (92 pass), `make exports` (2 pass),
  `make typecheck-tests` (0 errors) and the local `make typecheck`
  (0 in-tree errors) all green.

## [0.6.0] - 2026-11-05

REQ-014: the frozen **Skin Spec v1** lands as a pure port + display adapter.
Ticket: [`REQ-014`](./tickets/REQ-014-skin-port-adapter/ticket.md).

### Added

- **Skin port** (`ags-platform`, `ports/skin.ts`, PURE):
  `SkinTokens`, `SKIN_TOKEN_GROUPS` / `SKIN_VERSION`,
  `parseSkinJson`, `validateSkinCss`, `validateRoleExpression` /
  `isRoleExpression`, `composeSkinCss`,
  `createReplacingSkinCssSink`, `createSkin`, `createSkinValue`,
  `readSkinToken`, `skinTokenValue` and `SkinParseError`. The token map is the
  resolved `shape` / `surface` / `ink` / `type` / `rhythm` / `layout` groups.
  `surface.*` and `ink.*` must be palette role expressions (`@role`); literal
  hex, `transition`, and `structure`/`variant` groups/tokens are rejected. A
  skin never expands CSS or restructures a widget.
- **Skin adapter** (`ags-platform`, `adapters/skin.ts`): resolves
  `$XDG_CONFIG_HOME/ags/skin.css` and
  `$XDG_STATE_HOME/dotfiles/current/skin.json` as constants, composes the
  runtime palette block with the runtime-expanded skin CSS, and installs ONE
  replacing provider at `GTK_STYLE_PROVIDER_PRIORITY_USER` (800). The new
  provider is added before the previous one is removed, so the skin is the
  last-installed provider on every swap. Providers and `Gio.FileMonitor`s are
  retained in module-scoped sets (the GC trap), both artifacts are watched
  with the Theme adapter's 50 ms debounce, and `skinValue(key, fallback)`
  exposes an accessor-compatible reactive token cell.
- **Failure policy:** missing skin artifacts are a no-op (the app fallback CSS
  stays); a malformed skin keeps the previous provider and reports through
  `onError`; the app stylesheet and GTK theme are never modified.
- **Tests** (`tests/skin.test.ts`, 16 tests): palette-block composition and
  known-ink resolution, explicit USER priority, add-before-remove replacement,
  GC-safe watcher retention/cleanup, reload on either artifact, missing/
  malformed fallbacks, accessor fallback/update, and literal-hex / structure /
  transition rejection.

### Changed

- `index.ts` explicitly re-exports the Skin port, token/accessor helpers and
  the `skin` / `skinValue` adapter bindings (no `export *`).

### Release

- Annotated tag `v0.6.0` on the ticket branch's closeout commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: `make test` (87 pass), `make exports` (2 pass),
  `make typecheck-tests` (0 errors) and the local `make typecheck`
  (0 in-tree errors; 7 tolerated AGS-runtime errors) all green.

## [0.4.0] - 2026-11-01

REQ-013 Phase A: the Theme port becomes the palette provider — typed
`palette.v1` roles plus one change subscription, with the legacy `@color_*`
projection unchanged. Ticket:
[`REQ-013`](./tickets/REQ-013-theme-provider-roles/ticket.md).

### Added

- **Typed palette API** (`ags-platform`, `ports/palette.ts`):
  `Palette`, `PALETTE_VERSION`, `PALETTE_V1_ROLES`, `parsePaletteYaml`,
  `renderPaletteCss`, `paletteCssVariable`, `missingPaletteRoles` and
  `PaletteParseError`. `parsePaletteYaml` reads the runtime's machine-generated
  `current/colors.yaml` with no YAML dependency: top-level quoted/unquoted
  `role: "#hex"` scalars and comments, the legacy `colors:` list ignored, an
  optional `version:` scalar (default `"1"`). Malformed input fails closed with
  the artifact path and 1-based line. The 51-role `palette.v1` vocabulary is
  declared from runtime REQ-006 (50 Material roles + `on_backdrop`); additive
  producer roles are preserved.
- **Palette subscription and CSS projection on the Theme port**
  (`ags-platform`, `ports/theme.ts`): `Theme.palette()` and
  `Theme.subscribe(listener)`, `ThemeOptions`, `PaletteListener` and
  `composeThemeCss`. One `Gio.FileMonitor` is shared by every listener and is
  released by the last unsubscribe; listeners run only after the new palette
  has loaded and been applied. A malformed refresh keeps the previous
  palette/provider and reports through `onError`.
- **Role CSS convention** documented in `ports/palette.ts` and `README.md`:
  every declared role is projected as `@define-color <role> <hex>;`, so app
  CSS uses `@primary`, `@on_surface`, `@on_backdrop` with no alias prefix.
  `paletteCssVariable(role)` builds the `@role` reference.
- **Single composed provider**: the adapter reads the legacy `colors.css`, adds
  the role block, and installs the result as ONE provider — legacy content is
  the byte-identical prefix, so every current `@color_*` app resolves exactly
  as before. The adapter now also resolves
  `$XDG_STATE_HOME/dotfiles/current/colors.yaml` (via `GLib.get_user_state_dir`)
  and watches the link for atomic repoints.

### Changed

- `createTheme` now takes `ThemeOptions` (`legacyCssPath`, `palettePath`, `sink`,
  `readFile`, `watchFile`, `onError`) instead of `(palettePath, sink)`.
  `CssSink.apply` and `CssProviderHost.add` take CSS text (`load_from_string`)
  instead of a path, because the legacy sheet and role defines must travel in
  one provider. `createReplacingCssSink` keeps the add-then-remove contract.
  This is a port-level change only: apps keep calling `theme.apply()`.
- Pure suite grows to 62 tests: palette parsing/failures, quoted/unquoted hex,
  subscription + cleanup, one-monitor sharing, provider replacement, legacy
  byte-compatibility and the adapter's one-monitor/one-provider source shape.

### Deferred

- **Phase B** — kit CSS on role names plus per-app role migration (bar widgets,
  icme, btop-theme-studio, wallpaper-selector, capture, clipboard,
  notifications) and removal of the legacy aliases. Follow-up tickets; this
  release intentionally changes no app.

## [0.3.0] - 2026-10-26

The standalone AGS app contract lands in the platform, with the Theme fix that
live palette refreshes depend on. Tickets:
[`REQ-012`](./tickets/REQ-012-ags-app-manifest-helper/ticket.md),
[`BUG-001`](./tickets/BUG-001-theme-provider-accumulation/ticket.md).

### Added

- **App manifest types and validator** (`ags-platform`, `ports/app-manifest.ts`):
  `AgsAppManifestLive`, `AgsAppManifestRestart`, `AgsAppManifest`,
  `AGS_APP_MANIFEST_FILE`, `AGS_APP_MANIFEST_SCHEMA_VERSION`,
  `AGS_APP_PATH_SEGMENT_PATTERN`, `validateAgsAppManifest` and
  `parseAgsAppManifest`. The union mirrors the contracts schema:
  `additionalProperties: false`, `schemaVersion: 1`, one lowercase path segment
  for `app`/`instance`/`configDir`, and `mode: "restart"` rejects
  `holdsUnsavedState: true`. Invalid JSON is reported as a validation issue, not
  thrown. Deployed identity equality remains runtime-owned.
- **Palette-refresh handler** (`ags-platform`, `ports/palette-refresh.ts`):
  `PALETTE_REFRESH_COMMAND`, `createPaletteRefreshHandler`, and the
  `PaletteRefresh`/`PaletteRefreshRequestHandler`/`PaletteRefreshResult` types.
  The helper validates `["palette-refresh", "<appearance-hash>"]`, invokes the
  app refresh exactly once, and writes exactly one JSON-encoded string on every
  path: `{"ok":true}`, `{"ok":true,"deferred":"..."}` or
  `{"ok":false,"error":"...","retryable":bool}`. A concurrent request gets the
  retryable `busy` response; throws and rejections are retryable failures;
  malformed requests and invalid result objects are terminal failures. It never
  answers `ok:true` before an async refresh settles and never schedules
  follow-up work.
- **Template-conformance gate** (`ags-platform`, `ports/app-conformance.ts`):
  `AGS_APP_REQUIRED_FILES` and `checkAppRepo(reader)`. The pure check covers the
  required app-repo files, at least one CI workflow and test tree, the ticket
  template/INDEX flow, manifest shape and identity-field format, and a live
  app's `palette-refresh` handler registration in runtime source (not tests or
  tickets).
- **Conformance Node adapter + CLI** (`ags-platform/conformance/*`): the
  `createNodeAppRepoReader`/`checkAppRepoAt`/`formatAppConformanceReport`/
  `runAppConformanceCli` bindings, plus the invocable
  `conformance/check.ts` entry point (`node .../conformance/check.ts .`).
  `./conformance/*` is a separate export subpath so the GJS runtime bundle
  never pulls in `node:fs`. `make exports` now covers the new subpath.

### Fixed

- **BUG-001 — palette provider accumulation.** `adapters/theme.ts` routed every
  refresh through the AGS app CSS helper, which creates, adds and retains a
  `Gtk.CssProvider` per call. `ports/theme.ts` now exports
  `createReplacingCssSink(host)` plus `CssProviderHandle`/`CssProviderHost`: each
  apply adds the next provider before removing the previous one, and only
  removes a handle it added itself. The adapter binds that sink to
  `Gtk.CssProvider`/`Gtk.StyleContext` at `STYLE_PROVIDER_PRIORITY_USER` and no
  longer imports or calls `app.apply_css`. The app stylesheet installed at
  `app.start({ css })` and the GTK theme are untouched, and the public
  `Theme`/`CssSink` port is unchanged. A fake-display regression test proves
  `add:next → remove:previous` across repeated refreshes with exactly one
  provider installed.

### Release

- Annotated tag `v0.3.0` on the merged release commit.
- `package.json` remains `private` at `0.0.0`; the tag is the release identity.
- Gates: `make test` (48 pass), `make exports` (2 pass),
  `make typecheck-tests` (0 errors) and the local `make typecheck` (0 errors in
  the `ags-platform` tree; 7 tolerated AGS-runtime errors) all green.

Earlier releases (`v0.1.0` extracted platform, `v0.2.0` overlay lifecycle)
predate this changelog; their annotated tags are the record.
