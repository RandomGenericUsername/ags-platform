---
id: REQ-152
title: "Consumer icon-usage declarations: schemaVersion 3 gate, surface lint, skin/icon surface contract"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-152/
branch: ticket/REQ-152-icon-consumer-declaration
---

# Consumer icon-usage declarations: schemaVersion 3 gate, surface lint, skin/icon surface contract

> **Correction (BUG-004, `v1.7.1`):** the `icons.json.consumers` /
> `schemaVersion: 3` half of this ticket was reverted. Consumer declarations are
> a **tool-side artifact** (one declaration file per consumer plus a list
> document), and `icons.json` is back to the `v1.6.0` `schema_major 2` bytes.
> The declaration shape, surface map and lint below are kept and now live in
> `ports/icon-consumers.ts` as a standalone contract. See
> [`../BUG-004-consumer-declaration-artifact-home/ticket.md`](../BUG-004-consumer-declaration-artifact-home/ticket.md).

## Requirement

Slice 1 of the consumer-declaration program. Today `icons.json` declares the
corpus (groups, surfaces, variants) but nothing declares WHO uses which group on
which surface. `ags-bar`/`ags-capture-tool` know their call sites in source, the
runtime cannot check them, and `ags-icme` can only derive a tree from whatever
the bar happens to emit. The platform MUST publish the consumer-side contract so
one owner declares each fact.

The platform-owned pieces:

1. **A typed, validated declaration** (`ports/icon-consumers.ts`): consumer id,
   the surfaces it paints, its categories, and the flat group list. A category
   is `{ label, context, groups, opens_from? }`; `context` is a surface role
   (`bar`, `window`, `panel`, `card`, `cell`, `control`, `pill`, `overlay`).
   `opens_from` (a list of consumer-local control ids) marks a panel/overlay
   category opened from another control. JSON/YAML-serialisable, `version: 1`.
2. **The manifest v3 gate** (`ports/icon-manifest.ts`, `icons.json`):
   the reserved `schemaVersion` becomes `3` and `consumers` joins it as a
   reserved top-level section. The gate accepts 3 and rejects older/newer
   versions loudly in the existing style; `consumers` is parsed and typed, and
   it is never mistaken for a group. The registry exposes the declarations
   read-only (`getConsumers`/`getConsumer`/`hasConsumer`).
3. **The surface contract link** (`SKIN_SURFACE_ROLES` +
   `ICON_SURFACE_FOR_CONTEXT` as data): every skin surface role resolves to the
   icon surface its ink is painted with (`window`/`panel`/`card`/`cell`/
   `control`/`pill` -> `dark-glass`, `overlay` -> `solid`), and the one
   un-painted `bar` context -> `wallpaper`. The lint validates each category:
   every group used in a category must declare that category's surface in
   `serves` (`iconGroupSurfaces`), so a group in a `panel` category that serves
   only `wallpaper` fails. No per-category `surface` field exists: the context
   is the one owner and the mapping is the only derivation.
4. **Tests**: declaration shape/validation/refusals, the v3 manifest gate with
   v2 rejected, the surface lint (a wallpaper-only group in a dark-glass
   category fails), the skin/icon mapping, and the shipped `icons.json`.

Out of scope: the corpus producer, the app declarations' canonical homes, the
runtime projection, `ags-icme`, and every composition pin (reported, not
edited). The bundled `icons.json.consumers` carries the composition's known
consumers (`bar`, `capture-tool`) as the pre-converge fallback; the app/runtime
follow-ups own the canonical declarations.

## Acceptance

- [x] `ports/icon-consumers.ts` defines `IconConsumerDeclaration` /
  `IconConsumerCategory`, `ICON_CONSUMER_VERSION = 1`, `ICON_CONTEXTS`,
  `ICON_SURFACE_FOR_CONTEXT`, `iconSurfaceForContext`, the shape reader and the
  surface lint; a declaration round-trips through JSON unchanged.
- [x] The reader refuses: a non-1 version, a bad/blank id, a duplicate or
  unknown surface, an empty/duplicate group list, an empty category list, a
  duplicate/blank label, an unknown context, a category group outside the flat
  group list, an unclaimed flat group, a phantom consumer surface, duplicate
  groups in one category, and a blank/duplicate `opens_from`.
- [x] The lint refuses a category group the manifest does not declare and a
  group that does not serve the category's derived surface (wallpaper-only
  group in a `panel`/`dark-glass` category; dark-glass-only group in a `bar`
  category).
- [x] `ICON_MANIFEST_SCHEMA_VERSION` is `3`; `readIconManifest` accepts 3,
  splits `consumers` off the group map, validates/type it, and rejects 2, 1,
  version-less and future versions with named errors. The registry lints every
  consumer at import and exposes the map read-only.
- [x] The shipped `icons.json` is `schemaVersion: 3` with a `consumers` section
  (`bar`, `capture-tool`) that passes the lint against the shipped groups.
- [x] `make test typecheck-tests` and `make typecheck` are green.
- [x] Commit, annotated `v1.7.0` tag (never moved `v1.6.0`), merged to `main`
  and pushed; pin values reported, not edited.

## Evidence / verify

Run from `.worktrees/REQ-152/`, branch
`ticket/REQ-152-icon-consumer-declaration`, base `934aca5` (main, `v1.6.0`).

| Claim | Command | Result |
| --- | --- | --- |
| Full pure suite | `make test` | `tests 210 / pass 210 / fail 0`, exit 0 |
| Package/export gate | `make exports` | `tests 2 / pass 2 / fail 0`, exit 0 |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| All local gates | `make gates` | exit 0 |
| Declaration contract | `node --test tests/icon-consumers.test.ts` | 16 pass / 0 fail: surface map, valid round-trip, id/version/surface/group/category/`opens_from` refusals, wall-paper-only-in-panel lint, dark-glass-only-in-bar lint, unknown group, shipped refs |
| Manifest v3 gate | `node --test tests/icon-manifest.test.ts` | 14 pass / 0 fail: v3 split, **v2 rejected** (`v2 has no consumer declarations; re-emit the manifest with the schema_major 3 consumer projection`), v1/version-less/future rejected, consumer shape errors wrapped, shipped consumers lint clean |
| Shipped consumers | `node /tmp/opencode/req152/evidence.ts` | `manifest schemaVersion: 3`; `consumers: bar, capture-tool`; `shipped lint issues: 0`; contexts `bar->wallpaper window->dark-glass panel->dark-glass card->dark-glass cell->dark-glass control->dark-glass pill->dark-glass overlay->solid`; `bad lint: consumer "broken": category "Panels" is a "panel" (icon surface "dark-glass") but group "btop" serves [wallpaper]` |
| Byte format | `python3` round-trip of `icons.json` (`json.dumps(indent=2, sort_keys=True) + "\n"`) | identical after the v3 edit (the file keeps its sorted-key format) |

## Commits

| Commit | Subject |
| --- | --- |
| `f3c0b40` | `tickets: file REQ-152 consumer icon declarations` |
| `0bbefce` | `feat(REQ-152): declare icon consumers and gate the manifest at v3` |
| this closeout commit | `docs(REQ-152): document consumer declarations and v1.7.0` |

## Downstream (reported, not edited)

- **App repos** own the canonical declaration. The bundled
  `icons.json.consumers` carries `bar` and `capture-tool` as the pre-converge
  fallback only; the app slices must move those declarations into the app repos
  unchanged in shape (one `version: 1` object per consumer, categories with
  `context`, `opens_from` for panels).
- **`dotfiles-runtime`** must project the app declarations into
  `icons.json.consumers` and stamp `schemaVersion: 3`. The platform gate rejects
  a v2 artifact at import, so the producer and the platform pin move together.
- **`ags-icme`** can read `registry.getConsumers()` / `getConsumer(id)` and
  validate each `(group, surface)` slot with `iconConsumerAllows` instead of
  deriving usage only from the emitted bar layout.
- **`ags-bar` / `ags-capture-tool`** need no call-site change for parity; their
  refs already match the shipped declarations (verified by
  `tests/icon-consumers.test.ts`).

## Pin values (reported, not edited)

Read from `dotfiles-v3/dotfiles/provisioning/program-tuple.yaml` at closeout:

```text
ags-platform: v1.6.0   (this slice needs v1.7.0)
contracts: v0.14.0
dotfiles-assets: v1.2.1
```

This slice needs `ags-platform: v1.7.0`; `contracts` and `dotfiles-assets` do
not move. No composition file was edited.

## Deviations

- `opens_from` is an array of consumer-local control ids, not a scalar: one
  category (the bar's panels) is opened from several controls (`settings`,
  `network`, `bluetooth`, `battery`, `audio-output`, `audio-mic`). A `bar`
  category cannot declare it.
- The surface mapping is `pill -> dark-glass`, not `wallpaper`: a pill paints
  its own skin sheet and paints `on_surface` ink. The un-painted bar band is the
  separate `bar` context (`-> wallpaper`), which is why the table has a `bar` key
  beside the seven skin roles.
- The lint was eager in the adapter (import-time) while `readIconManifest`
  validated declaration shape only. **Reverted in `v1.7.1`**: the registry no
  longer reads declarations at all; `lintIconConsumers` is a tool-side call.

## Status

Complete on `ticket/REQ-152-icon-consumer-declaration`, worktree
`.worktrees/REQ-152/`, base `934aca5` (main, `v1.6.0`). Closeout commit tagged
`v1.7.0` and merged fast-forward to `main`; `v1.6.0` is never moved. No
other-repo edit and no pin edit. CI scope unchanged: `make test` +
`make typecheck-tests` on stock runners, `make typecheck` local.

## Correction (BUG-004, `v1.7.1`)

The declaration contract and its lint were right; the manifest home was wrong.

- **Kept**: `ports/icon-consumers.ts` (`version`/`id`/`surfaces`/`groups`/
  `categories`/`opens_from`), `ICON_CONTEXTS`, `SKIN_SURFACE_ROLES`,
  `ICON_SURFACE_FOR_CONTEXT`, `readIconConsumerDeclaration`, the per-category
  surface lint and `iconConsumerAllows`.
- **Added**: `readIconConsumerList` for a tool that reads N declaration files
  through one list document `{ "version": 1, "consumers": [ … ] }`;
  `lintIconConsumers`/`assertIconConsumers` accept the list or a by-id map.
- **Reverted**: `icons.json` to the exact `v1.6.0` bytes (`sha256
  4f58b985…`, `schemaVersion: 2`, no `consumers`); the manifest gate to
  `ICON_MANIFEST_SCHEMA_VERSION = 2` with `v3` rejected; the registry to its
  `v1.6.0` app-facing surface (no consumer accessors, no import-time lint).
- **Why**: the engine enforces app/platform `icons.json` byte equality (AD-37);
  app-owned declarations there would force a platform release per app
  declaration. `v1.7.0` remains tagged and is not moved; `v1.7.1` carries the
  correction.
