---
id: REQ-149
title: "Surface-aware icon chain: IconRef.surface, (group, surface, key), schemaVersion 2 gate"
kind: requirement
status: in-progress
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

- [ ] `IconRef` carries a required `surface`; the constructors and the chain
      take `(group, surface, key)`.
- [ ] Multi-surface group resolves `<stem>@<surface>.svg` per surface; a
      single-surface group keeps `<stem>.svg`.
- [ ] A wrong-surface request returns blank with reason `wrong-surface`, never
      the default surface's artifact and never the ref fallback.
- [ ] A variant-level `surface` override is honoured (only that surface
      resolves).
- [ ] Registry accepts a `schema_major 2` manifest and rejects `0`, `1`, a
      missing version and a non-object with a clear named error.
- [ ] A manifest group missing `surface`, naming an unknown surface, whose
      `serves` omits its own `surface`, or with malformed variants is rejected
      with the group named.
- [ ] `icons.json` is the `schema_major 2` projection of `dotfiles-assets
      v1.0.0` (`schemaVersion: 2`, `surface`/`serves`, no `system-*` rows) and
      passes the gate.
- [ ] Fixtures and tests cover surface selection, suffix naming, loud blanking
      and the version gate; the existing suites stay green.
- [ ] README and CHANGELOG document the surface chain and `v1.3.0`.
- [ ] `make test typecheck-tests` and the local `make typecheck` are green.
- [ ] Annotated `v1.3.0` tag on the closeout commit; branch merged
      fast-forward to `main`.

## Evidence / verify

Run from `.worktrees/REQ-149/`, branch
`ticket/REQ-149-icon-surface-chain`, base `85d35b8` (main, `v1.2.0`).

Filled in on closeout.

## Status

In progress on `ticket/REQ-149-icon-surface-chain`, worktree
`.worktrees/REQ-149/`, base `85d35b8` (main, `v1.2.0`).
