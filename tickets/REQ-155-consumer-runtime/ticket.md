---
id: REQ-155
title: "Runtime consumer-manifest loader: read the provisioning projection first, fall back to the bundled manifest"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-155/
branch: ticket/REQ-155-consumer-runtime
---

# Runtime consumer-manifest loader: read the provisioning projection first, fall back to the bundled manifest

## Requirement

Provisioning writes the validated per-app consumer-manifest projection to
`<install>/icon-consumers/<id>.json`, and the bench may write the same file to
apply an edit live. Every app must read that runtime copy FIRST and use its
bundled `icon-consumer.yaml` as the fallback, without a second implementation
per app.

1. **Pure core `ports/consumer-runtime.ts`**:
   `RuntimeConsumerManifest { manifest, source: "runtime" | "bundled", issue? }`
   and `loadRuntimeConsumerManifest(data, bundled, id?)`. A present `data` is
   validated and returned as `source: "runtime"` (with the optional id check);
   missing/invalid runtime data returns the validated bundled manifest with an
   `issue` and never throws at the caller. A broken bundled manifest is a
   packaging bug and still throws.
2. **GLib adapter `adapters/consumer-runtime.ts`**:
   `runtimeConsumerManifestPath(id)` =
   `${GLib.get_user_data_dir()}/dotfiles/icon-consumers/<id>.json`; the adapter
   stats/reads/parses, delegates to the core, and warns ONCE per id when the
   runtime file exists but is invalid. A missing file is normal (bundled, no
   warning). No throw beyond a broken bundled manifest.
3. Exports from `index.ts` and explicit package subpaths, with exports-gate
   coverage.
4. The existing manifest contract and `icons.json` are unchanged.
5. Release: annotated `v1.9.1`, merged/pushed; the composition pin value is
   reported, not edited here.

Out of scope: app call-site edits, the provisioning writer, the bench UI, and
every composition pin.

## Acceptance

- [x] `ports/consumer-runtime.ts` exports `loadRuntimeConsumerManifest` and
  `RuntimeConsumerManifest`; no `gi://`/`ags` import.
- [x] Runtime copy preferred; invalid/missing runtime copy falls back to the
  validated bundled manifest with an `issue`, never throwing.
- [x] `id` is enforced on the runtime copy (mismatch falls back) and on the
  bundled copy (mismatch throws).
- [x] A valid runtime copy does not validate the unused bundled copy; a broken
  bundled copy throws when it is the only copy.
- [x] `adapters/consumer-runtime.ts` exports `runtimeConsumerManifestPath` and
  the app-facing `loadRuntimeConsumerManifest(id, bundled)`; the warning guard
  is once per id; a missing file is silent.
- [x] `index.ts`, `package.json` and `tests/exports.test.ts` expose both
  subpaths; the pure core is aliased as `loadRuntimeConsumerManifestCore` at the
  root because the adapter owns the unaliased app-facing name.
- [x] `make test exports typecheck-tests typecheck` green; annotated `v1.9.1`,
  merged and pushed; `v1.9.0` never moved.

## Evidence / verify

Run from `.worktrees/REQ-155/`, branch `ticket/REQ-155-consumer-runtime`, base
`29001ab` (main, `v1.9.0`).

| Claim | Command | Result |
| --- | --- | --- |
| Full pure suite | `make test` | `tests 261 / pass 261 / fail 0`, exit 0 |
| Package/export gate | `make exports` | `tests 2 / pass 2 / fail 0`; both new subpaths resolve |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |

## Release

- Annotated tag: `v1.9.1`
- Composition pin to report: `ags-platform: v1.9.1`
