---
id: REQ-153
title: "Runtime icon provider: the live manifest is every app's source, the bundled copy a gated fallback"
kind: requirement
status: done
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

- [x] `ports/icon-provider.ts` exports `createManifestIconProvider`,
  `manifestArtifactName` and the options type; a fixture manifest resolves
  `bluetooth` to `bluetooth-on@wallpaper.svg` / the badge row on `dark-glass`,
  a single-surface group to its bare `<stem>.svg`, and a wrong surface to null.
- [x] `ports/icon-runtime.ts` exports `createRuntimeIconProvider`,
  `resolveRuntimeIcon`, `resolveRuntimeVariant` and the read-result/options
  types; a missing/invalid manifest returns the fallback and calls `warn`
  exactly once with the path and reason.
- [x] `adapters/icon-runtime.ts` exports `runtimeIconProvider`,
  `runtimeResolveIcon`, `runtimeResolveVariant`, the default path constants and
  the options type; the default provider is cached at module scope; no
  `gi://`/`ags` import exists in the two pure modules.
- [x] `package.json` declares `./adapters/icon-runtime`; `tests/exports.test.ts`
  asserts it resolves; `index.ts` re-exports the new API.
- [x] `registryProvider` / `resolveIcon` are unchanged; no 2-arg `resolve`.
- [x] `make test exports typecheck-tests typecheck` green.
- [x] Annotated `v1.8.0`, merged and pushed; `v1.7.1` never moved; pin values
  reported, not edited.

## Evidence / verify

Run from `.worktrees/REQ-153/`, branch `ticket/REQ-153-runtime-icon-provider`,
base `d453eb6` (main, `v1.7.1`).

| Claim | Command | Result |
| --- | --- | --- |
| Full pure suite | `make test` | `tests 230 / pass 230 / fail 0`, exit 0 |
| Package/export gate | `make exports` | `tests 2 / pass 2 / fail 0`; the new `./adapters/icon-runtime` key resolves to `adapters/icon-runtime.ts` |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| Pure provider | `node --test tests/icon-provider.test.ts` | 9 pass / 0 fail: multi-surface names, single-surface bare name, `surface_styles` through the chain, wrong-surface refusal, missing artifact, `manifestArtifactName`, v2 gate + eager validation |
| Runtime fallback + resolve | `node --test tests/icon-runtime.test.ts` | 10 pass / 0 fail: live build/default dir/explicit dir, missing/unreadable/invalid JSON/invalid manifest fallback with one warning, runtime resolve/variant, no `gi://`/`ags` import |
| Prototype | `node /tmp/opencode/req153/evidence.ts` | `volume wallpaper medium -> …/volume-medium@wallpaper.svg`; `volume dark-glass medium -> …/volume-medium@dark-glass.svg`; `volume solid medium -> null`; `wlogout wallpaper hibernate -> …/hibernate.svg`; `wlogout dark-glass hibernate -> null`; `missing manifest falls back: true warnings: 1`; invalid-JSON warning names the parse reason; wrong-surface warning matches `adapters/icon.ts` |

## Commits

| Commit | Subject |
| --- | --- |
| `81fae6f` | `tickets: file REQ-153 runtime icon provider` |
| this closeout commit | `feat(REQ-153): resolve icons from the live manifest` (tagged `v1.8.0`) |

## Downstream (reported, not edited)

- **`ags-notifications`, `ags-clipboard`, `ags-wallpaper-selector`,
  `ags-capture-tool`** switch their icon reads from the bundled
  `registryProvider` to `runtimeIconProvider()` /
  `runtimeResolveIcon` / `runtimeResolveVariant`.
- **The three 2-arg callers** (`notifications`, `clipboard`,
  `wallpaper-selector`) must drop `registryProvider.resolve(group, variant)`:
  the port is `(group, surface, variant)`. There is intentionally no 2-arg
  overload, so the typecheck catches the stale call.
- **`ags-bar`** can later delete its local `bar/icon-provider.ts` and import
  `createManifestIconProvider` from the platform; it already reads the live
  manifest.
- No runtime/corpus change: the runtime already emits
  `$XDG_STATE_HOME/dotfiles/current/icons/icons.json` at `schemaVersion: 2`.

## Pin values (reported, not edited)

`dotfiles-v3/dotfiles/provisioning/program-tuple.yaml` at closeout:

```text
ags-platform: v1.6.0   (this slice needs v1.8.0)
contracts: v0.14.0
dotfiles-assets: v1.2.1
```

No composition file was edited.

## Deviations

- The GLib adapter is a thin binding over a pure core
  (`ports/icon-runtime.ts`) because stock-runner tests may not import `gi://`;
  the pure core is what the tests exercise, and the adapter's cache is
  typecheck-covered. `runtimeIconProvider(options)` with explicit options builds
  a fresh provider (tests/tools); only the no-argument call is cached, so the
  process-wide "read once, warn once" holds for the default.
- `resolveIcon` was edited only to call the shared `iconWrongSurfaceWarning`
  helper; its signature, export and message text are unchanged.
- The `./adapters/*` wildcard already resolved the new file, but an explicit
  `./adapters/icon-runtime` entry is declared so the subpath is a first-class
  boundary fact, matching the `kit/desktop/render` precedent.

## Status

Complete on `ticket/REQ-153-runtime-icon-provider`, worktree
`.worktrees/REQ-153/`, base `d453eb6` (main, `v1.7.1`). Annotated `v1.8.0`
tagged on the closeout commit and merged fast-forward to `main`; `v1.7.1` is
never moved. No other-repo edit and no pin edit.
