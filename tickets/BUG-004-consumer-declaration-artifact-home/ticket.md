---
id: BUG-004
title: "Consumer declarations in icons.json couple app-owned data to the platform byte-equality gate"
kind: bug
status: in-progress
lane: 2
severity: high
links:
  openspec: none
  bmad: none
worktree: .worktrees/BUG-004/
branch: ticket/BUG-004-consumer-declaration-artifact-home
repro: "git show v1.6.0:icons.json | sha256sum; sha256sum icons.json; node -e 'const m=require(\"./icons.json\"); console.log(m.schemaVersion, !!m.consumers)'"
observed: "the hashes differ, and icons.json prints `3 true`: v1.7.0 put `consumers` in the app-facing corpus projection and gated schemaVersion 3."
expected: "the hashes are identical (4f58b985…), and icons.json prints `2 false`: declarations are a tool-side artifact, and the manifest is the unchanged schema_major 2 corpus projection."
---

# Consumer declarations in `icons.json` couple app-owned data to the platform byte-equality gate

## Repro

```bash
cd /home/inumaki/Development/dotfiles/ags-platform
git show v1.6.0:icons.json | sha256sum
sha256sum icons.json
node -e 'const m=require("./icons.json"); console.log(m.schemaVersion, !!m.consumers)'
```

## Observed

```text
4f58b9855cada5881560d645de78be6a33202670211b2b9614ca3d9f35a7a194  -   (v1.6.0)
efb2a5dfc3adf624cda35589c721fdb622f5bfab4bde3296347eb768a6e9869e  icons.json (v1.7.0)
3 true
```

`v1.7.0` added `consumers` to `icons.json` and bumped the gate to
`schemaVersion: 3` (REQ-152). The declaration shape and lint are right; the
HOME is wrong.

## Why the home is wrong (evidence)

- The engine enforces that an app tag's `icons.json` byte-equals the pinned
  platform artifact. `dotfiles-v3/.dev/dotfiles-provision-v0.1.120/ansible/
  roles/ags_apps_units/tasks/_verify_unit.yml:65-76` asserts
  `unit.checksum == platform.checksum` (AD-37), and
  `roles/verify/tasks/_verify_standalone.yml:133-146` asserts the same for the
  standalone install. An app cannot carry a different `icons.json` without
  failing verification.
- `ags-platform/icons.json` and `ags-bar/icons.json` are vendored copies of the
  corpus projection; no repo gate compares them to the corpus (`BUG-003` is the
  recorded consequence). The platform cannot know an app's declarations.
- Therefore app-owned declarations in `icons.json` mean: a declaration change in
  `ags-bar` breaks the byte-equality gate until `ags-platform` vendors the new
  bytes and releases — a circular app→platform→app coupling, and every app
  bundle ships declaration data no app reads.
- Consumers are read only by tooling (the icon workbench and engine gates), not
  by the app-facing icon resolution chain. The app-facing projection must stay
  exactly the corpus projection.

## Expected

- `icons.json` is restored byte-for-byte to the `v1.6.0` `schema_major 2`
  corpus projection (no `consumers`), so the AD-37 byte-equality gate keeps its
  single producer.
- Consumer declarations are a standalone, versioned TOOL-SIDE artifact: one
  consumer per declaration file (e.g. `icon-consumers.yaml` beside the consumer)
  plus a list document read with one call. The declaration shape, surface map
  and per-category lint stay exactly as reviewed.
- The manifest gate accepts exactly `2` and rejects `3` as a future version with
  the previous text (`this consumer implements schema_major 2`).
- The registry exposes no consumer accessors and does not lint declarations at
  import; the app-facing registry is unchanged from `v1.6.0`.

## Acceptance

- [ ] `ports/icon-consumers.ts` keeps the declaration shape/validation/lint and
  adds `readIconConsumerList` (N declarations, duplicate ids refused).
- [ ] `ports/icon-manifest.ts`, `adapters/icon-registry.ts`, `icons.json`,
  `index.ts` manifest exports and the v2 gate tests are restored to the
  `v1.6.0` behaviour; `icons.json` sha256 equals `v1.6.0`'s.
- [ ] Tests cover the standalone list, keep every declaration/lint refusal, the
  `v3 is rejected: this consumer implements schema_major 2` gate, and the
  shipped corpus projection.
- [ ] `make test exports typecheck-tests typecheck` green.
- [ ] Commit, annotated `v1.7.1` (never move `v1.7.0`), merge/push.

## Evidence / verify

Filled at closeout.

## Deviations

Recorded at closeout.
