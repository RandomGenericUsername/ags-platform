---
id: REQ-149
title: "Surface-aware icon chain: IconRef.surface, (group, surface, key), schemaVersion 2 gate"
kind: requirement
status: done
lane: 3
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-149/
branch: ticket/REQ-149-icon-surface-chain
---

# Surface-aware icon chain: IconRef.surface, (group, surface, key), schemaVersion 2 gate

## Requirement

Slice 5 of the cross-repo `dotfiles-v3` OpenSpec change
`add-icon-workbench` (`design.md` §3, §8 item 5; `specs/icon-schema-v2/spec.md`;
`tasks.md` §5; `inputs/icon-architecture.md` §4.4). The asset corpus moved to
`schema_major 2` (`dotfiles-assets v1.0.0`): `surface` is a declared group
dimension, `serves` lists every surface a group renders on, the 12 `system-*`
rows are retired, and the consumer resolves the surface instead of picking a
pre-rendered duplicate row.

`ags-platform` MUST:

- Give `IconRef` a required `surface` declaring WHERE the icon sits. Ink
  selection stays a render-time concern (the runtime bakes it into the
  artifact); the platform never paints.
- Change the one resolution chain to
  `(group, surface, state-key) -> bar_mappings.states -> variant -> artifact`:
  `iconByStateKey(group, surface, key)`, `iconByVariant(group, surface, fn)`.
- Derive the artifact name mechanically: multi-surface groups
  (`serves.length > 1`) resolve `<output stem>@<surface>.svg`; single-surface
  groups keep today's unprefixed `<stem>.svg` so external consumers
  (`wlogout` CSS) never move.
- Blank a wrong-surface request loudly: a group that does not serve the
  requested surface resolves to no source and reports the reason
  (`wrong-surface`); it never falls back to another surface's artifact.
- Keep the registry `schemaVersion` gate and bump it to 2: a
  `schema_major 2` manifest (`dotfiles-assets v1.0.0` + the runtime producer)
  is accepted; a `schemaVersion: 1` (or version-less) manifest is rejected with
  a clear, named error instead of a half-read group map.
- Refresh the bundled `icons.json` consumer manifest to the `schema_major 2`
  projection of the pinned corpus (surface/serves, no `system-*` rows) so the
  gate is applied to this repo's own artifact, not just to fixtures.
- Cover the chain with tests (surface selection, suffix naming, loud blanking,
  version gate) using `schemaVersion: 2` fixtures; every existing test stays
  green.

Out of scope (other repos / other slices): the renderer (itr), the corpus
(`dotfiles-assets`), the manifest producer (`dotfiles-runtime` slice 6), and
the 32 consumer call sites (`ags-bar`, slice 7). No pin edits here; the
program tuple is reported, not edited.

## Acceptance

- [x] `IconRef` carries a required `surface`; the constructors and the chain
      take `(group, surface, key)`.
- [x] Multi-surface group resolves `<stem>@<surface>.svg` per surface; a
      single-surface group keeps `<stem>.svg`.
- [x] A wrong-surface request returns blank with reason `wrong-surface`, never
      the default surface's artifact and never the ref fallback.
- [x] A variant-level `surface` override is honoured (only that surface
      resolves).
- [x] Registry accepts a `schema_major 2` manifest and rejects `0`, `1`, a
      missing version and a non-object with a clear named error.
- [x] A manifest group missing `surface`, naming an unknown surface, whose
      `serves` omits its own `surface`, or with malformed variants is rejected
      with the group named.
- [x] `icons.json` is the `schema_major 2` projection of `dotfiles-assets
      v1.0.0` (`schemaVersion: 2`, `surface`/`serves`, no `system-*` rows) and
      passes the gate.
- [x] Fixtures and tests cover surface selection, suffix naming, loud blanking
      and the version gate; the existing suites stay green.
- [x] README and CHANGELOG document the surface chain and `v1.3.0`.
- [x] `make test typecheck-tests` and the local `make typecheck` are green.
- [x] Annotated `v1.3.0` tag on the closeout commit; branch merged
      fast-forward to `main`.

## Evidence / verify

Run from `.worktrees/REQ-149/`, branch
`ticket/REQ-149-icon-surface-chain`, base `85d35b8` (main, `v1.2.0`).

| Claim | Command | Result |
| --- | --- | --- |
| Full pure suite | `make test` | `tests 151 / pass 151 / fail 0`, exit 0 (was 136 pass) |
| Package/export gate | `make exports` | `2 pass / 0 fail`, exit 0 |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| All local gates | `make gates` | exit 0 |
| The shipped `schema_major 1` artifact is rejected | `node /tmp/opencode/req149/reject-v1.mjs` (the old `icons.json` through `readIconManifest`) | `IconManifestError: icons manifest schemaVersion 1 is not supported: this consumer implements schema_major 2 (v1 has no surface declarations; re-emit the manifest from dotfiles-assets v1.0.0)` |
| Surface chain on the shipped manifest | `node /tmp/opencode/req149/chain.mjs` | `bar volume ok volume-medium@wallpaper.svg`; `panel volume ok volume-medium@dark-glass.svg`; `wlogout ok hibernate.svg`; `power solid ok power-menu-modern-with-background@solid.svg`; `wrong surface BLANK reason=wrong-surface key=hibernate` |
| Surface selection / suffix / loud blanking | `node --test tests/icon-source.test.ts` | 8 pass (one row serves bar+panel, single-surface prefix-free, wrong-surface cannot leak even from a provider that would answer anything, fallback never used for a wrong surface, variant `surface` override) |
| Version gate + group validation | `node --test tests/icon-manifest.test.ts` | 7 pass (v2 accepted + version key split off; v1 rejected; version-less rejected; non-object/future version rejected; group surface/serves/variant errors name the group; shipped `icons.json` is the v2 projection) |
| Manifest provenance | `git show v1.0.0:icons/mappings/icons.yaml` in `dotfiles-assets`; one-off projection (`python3`) then `json.dumps(indent=2, sort_keys=True)` | 23 groups / 130 variants (142 - 12 `system-*`), 4 multi-surface groups, 0 `system-*` variants, `schemaVersion: 2`; the format round-trips byte-for-byte, so slice 6's byte guard still holds |
| Template collapse only | old vs new `icons.json` name/output/template/bar_mappings diff | outputs and `bar_mappings` unchanged; only `system-*` rows retired, `serves` added, and templates repointed at the canonical art (the v1.0.0 collapse) |
| Scope stayed in `ags-platform` | `git diff --name-only 85d35b8..HEAD` | only `README.md`, `CHANGELOG.md`, `icons.json`, `index.ts`, `ports/icon-*`, `adapters/icon*`, the icon tests/fixtures and the ticket/INDEX |

## Downstream parity audit

- **`dotfiles-runtime` (slice 6)**: `dotfiles-v3/scripts/sync-icons-manifest.py`
  copies `CARRY = ("variants", "color_mappings", "bar_mappings")` only. A v2
  manifest must also carry `surface` and `serves` per group, or the platform
  gate rejects the produced artifact (`"surface" is missing`). The producer
  slice owns that edit and its drift gate.
- **`ags-bar` / `ags-apps` (slice 7)**: every call site moves from
  `iconByStateKey(group, key)` / `"system-" + variant` to
  `iconByStateKey(group, surface, key)`. Consumers pinned to `v1.2.0` are
  unaffected (the old port and the old manifest ship together at that tag).
- **Program tuple**: `dotfiles-v3/dotfiles/provisioning/program-tuple.yaml`
  line 13 is `ags-platform: v1.2.0`; the value this slice needs is
  `ags-platform: v1.3.0`. Not edited here (composition repo, separate pin bump).

## Commits

| Commit | Subject |
| --- | --- |
| `9482a28` | `tickets: file REQ-149 surface-aware icon chain` |
| `b33852e` | `feat(REQ-149): resolve icons by (group, surface, state key)` |
| this closeout commit | `docs(REQ-149): document the surface chain and v1.3.0` |

## Status

Complete on `ticket/REQ-149-icon-surface-chain`, worktree
`.worktrees/REQ-149/`, base `85d35b8` (main, `v1.2.0`). The closeout commit is
tagged `v1.3.0` and the branch is merged fast-forward to `main`. No
other-repo edit and no pin edit; the program tuple needs
`ags-platform: v1.3.0`.
