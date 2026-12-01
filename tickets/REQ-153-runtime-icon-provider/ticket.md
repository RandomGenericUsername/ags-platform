---
id: REQ-153
title: "Runtime icon provider: the live manifest is every app's source, the bundled copy a gated fallback"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-153/
branch: ticket/REQ-153-runtime-icon-provider
---

# Runtime icon provider: the live manifest is every app's source, the bundled copy a gated fallback

## Requirement

Four apps (`notifications`, `clipboard`, `wallpaper-selector`, `capture-tool`)
read the platform's **bundled** `icons.json` (the `schema_major 2` projection
vendored in this repo), while only `ags-bar` reads the runtime-emitted live
manifest at `$XDG_STATE_HOME/dotfiles/current/icons/icons.json`. A new corpus
group is therefore invisible to those apps until a platform release re-vendors
the projection; `BUG-003` (stale projection -> 207 blanks) is that class.

Three of those apps also still call the 2-arg
`registryProvider.resolve(group, variant)`. The port signature is
`resolve(group, surface, variant)`, so the second argument is read as a surface,
resolution returns null, and the widget silently falls back.

The platform MUST expose the live-manifest source once, surface-aware:

1. **Pure provider factory** (`ports/icon-provider.ts`): port the bar's proven
   `createManifestIconProvider(data, { dir, exists })` and
   `manifestArtifactName(data, group, surface, variant)`; eager
   `readIconGroup`, the `readIconManifest` v2 gate, and the one artifact-naming
   rule. No `gi://`, no `ags`.
2. **GLib runtime adapter** (`adapters/icon-runtime.ts`, subpath
   `ags-platform/adapters/icon-runtime`): `runtimeIconProvider(options?)` reads
   the default live manifest once per process, caches it, and on
   missing/unreadable/invalid falls back to `registryProvider` with ONE warning
   naming the path and the exact reason (never throw, never blank the desktop);
   `runtimeResolveIcon(ref, state, provider?)` runs the platform chain with the
   `adapters/icon.ts` wrong-surface warning; `runtimeResolveVariant(group,
   surface, variant, provider?)` returns a file or null.
3. **Compatibility**: `registryProvider` and `resolveIcon` stay unchanged; no
   2-arg `resolve` is added anywhere. The apps move to the runtime helpers.
4. **Tests** (stock runner): fake manifest bytes + injected `exists` cover
   surface-aware names (`<stem>@<surface>.svg`), single-surface bare names,
   styles/`surface_styles`, wrong-surface refusal, eager validation and the v2
   gate; the pure runtime factory covers missing/invalid fallback + one warning;
   runtime resolve runs on a fixture manifest; the pure modules import no
   `gi://`/`ags`.
5. The package boundary declares and gates the new subpath.

Out of scope: app call-site edits (reported), the corpus/runtime producer, and
every composition pin (reported, not edited).

## Acceptance

- [ ] `ports/icon-provider.ts` exports `createManifestIconProvider`,
  `manifestArtifactName` and the options type; a fixture manifest resolves
  `bluetooth` to `bluetooth-on@wallpaper.svg` / the badge row on `dark-glass`,
  a single-surface group to its bare `<stem>.svg`, and a wrong surface to null.
- [ ] `ports/icon-runtime.ts` exports `createRuntimeIconProvider`,
  `resolveRuntimeIcon`, `resolveRuntimeVariant` and the read-result/options
  types; a missing/invalid manifest returns the fallback and calls `warn`
  exactly once with the path and reason.
- [ ] `adapters/icon-runtime.ts` exports `runtimeIconProvider`,
  `runtimeResolveIcon`, `runtimeResolveVariant`, the default path constants and
  the options type; the default provider is cached at module scope; no
  `gi://`/`ags` import exists in the two pure modules.
- [ ] `package.json` declares `./adapters/icon-runtime`; `tests/exports.test.ts`
  asserts it resolves; `index.ts` re-exports the new API.
- [ ] `registryProvider` / `resolveIcon` are unchanged; no 2-arg `resolve`.
- [ ] `make test exports typecheck-tests typecheck` green.
- [ ] Annotated `v1.8.0`, merged and pushed; `v1.7.1` never moved; pin values
  reported, not edited.

## Evidence / verify

Filled at closeout.

## Pin values (reported, not edited)

Read at closeout. This slice needs `ags-platform: v1.8.0`; `contracts` and
`dotfiles-assets` do not move.

## Deviations

Recorded at closeout.
