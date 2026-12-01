---
id: BUG-004
title: "Consumer declarations in icons.json couple app-owned data to the platform byte-equality gate"
kind: bug
status: done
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

- [x] `ports/icon-consumers.ts` keeps the declaration shape/validation/lint and
  adds `readIconConsumerList` (N declarations, duplicate ids refused).
- [x] `ports/icon-manifest.ts`, `adapters/icon-registry.ts`, `icons.json`,
  `index.ts` manifest exports and the v2 gate tests are restored to the
  `v1.6.0` behaviour; `icons.json` sha256 equals `v1.6.0`'s.
- [x] Tests cover the standalone list, keep every declaration/lint refusal, the
  `v3 is rejected: this consumer implements schema_major 2` gate, and the
  shipped corpus projection.
- [x] `make test exports typecheck-tests typecheck` green.
- [x] Commit, annotated `v1.7.1` (never move `v1.7.0`), merge/push.

## Evidence / verify

Run from `.worktrees/BUG-004/`, branch
`ticket/BUG-004-consumer-declaration-artifact-home`, base `c7910af` (main,
`v1.7.0`).

| Claim | Command | Result |
| --- | --- | --- |
| `icons.json` is byte-identical to `v1.6.0` | `sha256sum icons.json; git show v1.6.0:icons.json \| sha256sum` | both `4f58b9855cada5881560d645de78be6a33202670211b2b9614ca3d9f35a7a194` |
| No consumers section; schema 2 | `node -e 'const m=require("./icons.json"); console.log(m.schemaVersion, !!m.consumers)'` | `2 false` |
| Full pure suite | `make test` | `tests 211 / pass 211 / fail 0`, exit 0 |
| Package/export gate | `make exports` | `tests 2 / pass 2 / fail 0`, exit 0 |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| v2 gate restored | `node --test tests/icon-manifest.test.ts` | 13 pass / 0 fail: v2 accepted; v1/version-less/future rejected; **`a schema_major 3 manifest is rejected: this consumer implements schema_major 2`**; shipped `icons.json` is the `schema_major 2` projection with no `consumers` key |
| Tool-side declaration contract | `node --test tests/icon-consumers.test.ts` | 18 pass / 0 fail: shape/refusals, the surface map, the wallpaper-group-in-`panel` lint failure, `readIconConsumerList` aggregate/duplicate-id refusals, list lint |
| Aggregate + lint prototype | `node /tmp/opencode/bug004/evidence.ts` | `manifest schemaVersion: 2`; `icons.json has consumers: false`; `list ids: bar, capture-tool`; `list lint issues: 0`; contexts map; `bad lint: consumer "broken": category "Panels" is a "panel" (icon surface "dark-glass") but group "btop" serves [wallpaper]` |

## Fix

- `ports/icon-consumers.ts` stays the declaration contract; `readIconConsumerList`
  is added for N declaration files, and `lintIconConsumers` /
  `assertIconConsumers` accept a list or a by-id map.
- `ports/icon-manifest.ts`, `adapters/icon-registry.ts`, `icons.json`,
  `tests/icon-manifest.test.ts` and `tests/icon-source.test.ts` are restored to
  `v1.6.0`; the v3 fixture is deleted.
- `index.ts` exports the consumers module symbols (and the new list reader) but
  no registry consumer accessors (the registry has none).
- README/CHANGELOG/REQ-152 record the correction; the `v1.7.0` entry is marked
  superseded, not rewritten.

## Commits

| Commit | Subject |
| --- | --- |
| `350ab83` | `tickets: file BUG-004 consumer declaration artifact home` |
| `ce38810` | `fix(BUG-004): make consumer declarations a tool-side artifact` |
| `f522c47` | `docs(BUG-004): record the tool-side declaration correction and v1.7.1` (tagged `v1.7.1`) |

## Pin values (reported, not edited)

`dotfiles-v3/dotfiles/provisioning/program-tuple.yaml` at closeout:

```text
ags-platform: v1.6.0   (this slice needs v1.7.1)
contracts: v0.14.0
dotfiles-assets: v1.2.1
```

No composition file was edited.

## Deviations

- The list document uses the declaration contract's `version: 1` for both the
  document and its entries (one version line per fact family); there is no
  separate list version to drift.
- `readIconConsumerDeclaration(value, id?)` keeps the optional expected id for
  tools that know it from a file name; a plain declaration file passes nothing.
- The registry has no consumer accessors at all (not even read-only): the icon
  registry is app-facing and never reads declarations. Tools import
  `ags-platform/ports/icon-consumers` directly.

## Status

Complete on `ticket/BUG-004-consumer-declaration-artifact-home`, worktree
`.worktrees/BUG-004/`, base `c7910af` (main, `v1.7.0`). Annotated `v1.7.1`
tagged on the closeout commit and merged fast-forward to `main`; `v1.7.0` is
never moved. No other-repo edit and no pin edit.
