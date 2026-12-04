# Ticket index

> Counting rule: completeness checks cover item files (`tickets/<id>-<slug>/ticket.md`) only.
> `tickets/_template/` (and any `tickets/_fixtures/`) are excluded from INDEX completeness counting.
> Entry format: link — title | `status` | execution links. Epics add `done/total children done`, done-when, and one nested line per child. Bugs add severity. Spikes add timebox state.

## Active epics

- [EPIC-001-extract-and-publish-platform/ticket.md](./EPIC-001-extract-and-publish-platform/ticket.md) — Extract and publish the AGS platform | `done` | links: none | 10/10 children done
  - done-when: ags-platform carries the platform ports + shared adapters + the one event client, extracted in-place in dotfiles-v3 with all gates green, then published with CI; apps depend only on it.
  - [REQ-001-harden-extraction-gates/ticket.md](./REQ-001-harden-extraction-gates/ticket.md) — Harden the typecheck gates before extraction | `done` | openspec: harden-extraction-gates
  - [REQ-002-kit-shell-four-shapes/ticket.md](./REQ-002-kit-shell-four-shapes/ticket.md) — Kit completeness + Shell + four widget shapes | `done` | openspec: kit-shell-four-shapes
  - [REQ-003-reactive-domain-read-models/ticket.md](./REQ-003-reactive-domain-read-models/ticket.md) — Reactive domain read models | `done` | openspec: reactive-domain-read-models
  - [REQ-004-uniform-icon-contract/ticket.md](./REQ-004-uniform-icon-contract/ticket.md) — Uniform icon contract + single manifest owner | `done` | openspec: uniform-icon-contract
  - [REQ-005-one-event-client/ticket.md](./REQ-005-one-event-client/ticket.md) — One event client (hub + job control + mandatory restart contract) | `done` | openspec: one-event-client
  - [REQ-006-surfaces-popup-host/ticket.md](./REQ-006-surfaces-popup-host/ticket.md) — Surfaces + PopupHost | `done` | openspec: surfaces-popup-host
  - [REQ-007-preferences-notifier-theme/ticket.md](./REQ-007-preferences-notifier-theme/ticket.md) — Preferences + Notifier + Theme ports | `done` | openspec: preferences-notifier-theme
  - [REQ-008-migrate-widgets-to-shapes/ticket.md](./REQ-008-migrate-widgets-to-shapes/ticket.md) — Migrate the bar widgets onto the shapes | `done` | openspec: migrate-widgets-to-shapes
  - [REQ-009-extract-platform-in-place/ticket.md](./REQ-009-extract-platform-in-place/ticket.md) — Extract the platform in-place in dotfiles-v3 | `done` | openspec: extract-platform-in-place
  - [REQ-010-publish-ags-platform/ticket.md](./REQ-010-publish-ags-platform/ticket.md) — Publish ags-platform + CI | `done` | openspec: publish-ags-platform

## Requirements

- [REQ-011-overlay-lifecycle/ticket.md](./REQ-011-overlay-lifecycle/ticket.md) — Overlay lifecycle primitive (present-first, defer-heavy, skip-when-unchanged) | `in-progress` | links: none
- [REQ-012-ags-app-manifest-helper/ticket.md](./REQ-012-ags-app-manifest-helper/ticket.md) — AGS app manifest helper, palette-refresh handler helper and template conformance | `done` | links: none
- [REQ-013-theme-provider-roles/ticket.md](./REQ-013-theme-provider-roles/ticket.md) — Theme provider: `palette.v1` role API + change subscription | `done` | tag: v0.4.0 (Phase A); Phase B complete per Outcome
- [REQ-014-skin-port-adapter/ticket.md](./REQ-014-skin-port-adapter/ticket.md) — Skin port + adapter: composed skin CSS, reactive tokens, USER priority | `done` | tag: v0.6.0
- [REQ-015-skin-token-validation/ticket.md](./REQ-015-skin-token-validation/ticket.md) — Skin token validation: per-token kinds for the frozen v0.6.0 vocabulary | `done` | tag: v0.7.0
- [REQ-016-skin-app-scope/ticket.md](./REQ-016-skin-app-scope/ticket.md) — App-scoped Skin factory: per-configDir CSS and shared token map | `done` | tag: v0.8.0
- [REQ-017-appearance-adapter/ticket.md](./REQ-017-appearance-adapter/ticket.md) — Unified Appearance consumer: one provider, one monitor, one apply | `done` | tag: v0.9.0
- [REQ-018-palette-mode-metadata/ticket.md](./REQ-018-palette-mode-metadata/ticket.md) — Palette parser accepts theme-producer mode metadata | `done` | tag: v0.9.1
- [REQ-019-generations-v3/ticket.md](./REQ-019-generations-v3/ticket.md) — Generations v3 state-only appearance consumer + generation-bound refresh | `done` | tag: v1.0.0 | worktree: .worktrees/REQ-019/ | branch: ticket/REQ-019-generations-v3
- [REQ-020-surface-window-role/ticket.md](./REQ-020-surface-window-role/ticket.md) — Appearance parser accepts the required contracts v0.12.0 `surface.window` role | `done` | tag: v1.1.0 | worktree: .worktrees/REQ-020/ | branch: ticket/REQ-020-surface-window-role
- [REQ-149-icon-surface-chain/ticket.md](./REQ-149-icon-surface-chain/ticket.md) — Surface-aware icon chain: `IconRef.surface`, `(group, surface, key)`, schemaVersion 2 gate | `done` | tag: v1.3.0 | worktree: .worktrees/REQ-149/ | branch: ticket/REQ-149-icon-surface-chain
- [REQ-150-icon-surface-styles/ticket.md](./REQ-150-icon-surface-styles/ticket.md) — Per-surface style resolution: `surface_styles` in the icon manifest gate and chain | `done` | tag: v1.4.0 | worktree: .worktrees/REQ-150/ | branch: ticket/REQ-150-icon-surface-styles
- [REQ-022-desktop-kit/ticket.md](./REQ-022-desktop-kit/ticket.md) — Desktop kit: one bar descriptor + presentational widgets shared by the bar and the icon workbench | `done` | tag: v1.5.0 | worktree: .worktrees/REQ-022/ | branch: ticket/REQ-022-desktop-kit
- [REQ-151-desktop-panels/ticket.md](./REQ-151-desktop-panels/ticket.md) — Desktop panels: every bar popup as a shared kit component + descriptor section | `done` | tag: v1.6.0 | worktree: .worktrees/REQ-151/ | branch: ticket/REQ-151-desktop-panels
- [REQ-152-icon-consumer-declaration/ticket.md](./REQ-152-icon-consumer-declaration/ticket.md) — Consumer icon-usage declarations: schemaVersion 3 gate, surface lint, skin/icon surface contract | `done` | tag: v1.7.0 (manifest half superseded by BUG-004) | worktree: .worktrees/REQ-152/ | branch: ticket/REQ-152-icon-consumer-declaration
- [REQ-153-runtime-icon-provider/ticket.md](./REQ-153-runtime-icon-provider/ticket.md) — Runtime icon provider: the live manifest is every app's source, the bundled copy a gated fallback | `done` | tag: v1.8.0 | worktree: .worktrees/REQ-153/ | branch: ticket/REQ-153-runtime-icon-provider
- [REQ-154-consumer-manifest-v1/ticket.md](./REQ-154-consumer-manifest-v1/ticket.md) — Per-app consumer manifest: typed slots/panels/elements + registry seam + the dotfiles-assets v1.5.0 projection | `done` | tag: v1.9.0 | worktree: .worktrees/REQ-154/ | branch: ticket/REQ-154-consumer-manifest-v1
- [REQ-155-consumer-runtime/ticket.md](./REQ-155-consumer-runtime/ticket.md) — Runtime consumer-manifest loader: provisioning projection first, bundled manifest fallback | `done` | tag: v1.9.1 | worktree: .worktrees/REQ-155/ | branch: ticket/REQ-155-consumer-runtime
- [REQ-156-consumer-slot-spot/ticket.md](./REQ-156-consumer-slot-spot/ticket.md) — Consumer slot `spot`: group runtime modes of one visual place | `done` | tag: v1.9.2 | worktree: .worktrees/REQ-156/ | branch: ticket/REQ-156-consumer-slot-spot

## Bugs

- [BUG-001-theme-provider-accumulation/ticket.md](./BUG-001-theme-provider-accumulation/ticket.md) — Theme adapter adds a CSS provider per refresh instead of replacing one | `done` | severity: medium
- [BUG-002-appearance-css-hex-validation/ticket.md](./BUG-002-appearance-css-hex-validation/ticket.md) — Appearance CSS validation mistakes the notifications window ID for a hex colour | `done` | severity: high | tag: v1.0.1 | worktree: .worktrees/BUG-002/ | branch: ticket/BUG-002-appearance-css-hex-validation
- [BUG-003-stale-icon-manifest-projection/ticket.md](./BUG-003-stale-icon-manifest-projection/ticket.md) — Bundled `icons.json` is the stale v1.1.0 projection, so new surfaces blank | `done` | severity: high | tag: v1.4.1 | worktree: .worktrees/BUG-003/ | branch: ticket/BUG-003-stale-icon-manifest-projection
- [BUG-004-consumer-declaration-artifact-home/ticket.md](./BUG-004-consumer-declaration-artifact-home/ticket.md) — Consumer declarations in `icons.json` couple app-owned data to the platform byte-equality gate | `done` | severity: high | tag: v1.7.1 | worktree: .worktrees/BUG-004/ | branch: ticket/BUG-004-consumer-declaration-artifact-home
- [BUG-005-consumer-category-surface-override/ticket.md](./BUG-005-consumer-category-surface-override/ticket.md) — Consumer category surface is not always the context default: solid `ui` in a window is rejected | `done` | severity: high | tag: v1.8.1 | worktree: .worktrees/BUG-005/ | branch: ticket/BUG-005-consumer-category-surface-override

## Ops tasks

- [OPS-001-index-status-sync](./OPS-001-index-status-sync/ticket.md) — Sync REQ-013 INDEX status with the shipped v0.4.0 tag | `done` | worktree: .worktrees/OPS-001/ | branch: ticket/OPS-001-index-status-sync

## Spikes

(none)

## Tasks

(none)

## Done (links only, newest last)

(none)
- [REQ-021-sound-icons/ticket.md](./REQ-021-sound-icons/ticket.md) — Regenerate icons.json for media-controls and settings gear | `done` | tag: v1.2.0 | worktree: .worktrees/REQ-021/ | branch: ticket/REQ-021-sound-icons
