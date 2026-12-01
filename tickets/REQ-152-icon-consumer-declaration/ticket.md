---
id: REQ-152
title: "Consumer icon-usage declarations: schemaVersion 3 gate, surface lint, skin/icon surface contract"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-152/
branch: ticket/REQ-152-icon-consumer-declaration
---

# Consumer icon-usage declarations: schemaVersion 3 gate, surface lint, skin/icon surface contract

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

- [ ] `ports/icon-consumers.ts` defines `IconConsumerDeclaration` /
  `IconConsumerCategory`, `ICON_CONSUMER_VERSION = 1`, `ICON_CONTEXTS`,
  `ICON_SURFACE_FOR_CONTEXT`, `iconSurfaceForContext`, the shape reader and the
  surface lint; a declaration round-trips through JSON unchanged.
- [ ] The reader refuses: a non-1 version, a bad/blank id, a duplicate or
  unknown surface, an empty/duplicate group list, an empty category list, a
  duplicate/blank label, an unknown context, a category group outside the flat
  group list, an unclaimed flat group, a phantom consumer surface, duplicate
  groups in one category, and a blank/duplicate `opens_from`.
- [ ] The lint refuses a category group the manifest does not declare and a
  group that does not serve the category's derived surface (wallpaper-only
  group in a `panel`/`dark-glass` category; dark-glass-only group in a `bar`
  category).
- [ ] `ICON_MANIFEST_SCHEMA_VERSION` is `3`; `readIconManifest` accepts 3,
  splits `consumers` off the group map, validates/type it, and rejects 2, 1,
  version-less and future versions with named errors. The registry lints every
  consumer at import and exposes the map read-only.
- [ ] The shipped `icons.json` is `schemaVersion: 3` with a `consumers` section
  (`bar`, `capture-tool`) that passes the lint against the shipped groups.
- [ ] `make test typecheck-tests` and `make typecheck` are green.
- [ ] Commit, annotated `v1.7.0` tag (never moved `v1.6.0`), merged to `main`
  and pushed; pin values reported, not edited.

## Evidence / verify

Filled at closeout.

## Pin values (reported, not edited)

Read from `dotfiles-v3/dotfiles/provisioning/program-tuple.yaml` at closeout.
This slice needs `ags-platform: v1.7.0`; `contracts` and `dotfiles-assets` do
not move. No composition file is edited here.

## Deviations

Recorded at closeout.
