---
id: REQ-154
title: "Per-app consumer manifest: typed slots/panels/elements, the registry seam, and the dotfiles-assets v1.5.0 projection"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-154/
branch: ticket/REQ-154-consumer-manifest-v1
---

# Per-app consumer manifest: typed slots/panels/elements, the registry seam, and the dotfiles-assets v1.5.0 projection

## Requirement

The platform owns the typed contract for the per-app consumer manifest that the
bar and the icon bench will consume (design
`dotfiles-v3/.worktrees/REQ-149/docs/118-icon-consumer-manifest.md` §4):

1. **`ports/consumer-manifest.ts`** (pure, stock-runner): `ConsumerManifest`,
   `ConsumerSlot` (exactly one of `state`/`variant`), `ConsumerPanel` with a
   resolving `trigger`/`parent`, the standard `ConsumerElement` catalog
   (`row`, `icon`, `slider`, `switch`, `icon-toggle`, `button`, `disclosure`,
   `section-header`, `hero`, `segmented`, `empty`, `footer-row`) plus the
   bespoke `component`, and `ConsumerScript` for non-AGS file consumers.
2. **Readers**: `readConsumerManifest` (version, id, one id namespace,
   state/variant exactly-one, trigger/parent resolution, known element kinds,
   unknown keys refused) and `readConsumerRegistry` (the app's build-time
   `{states, values, conditions, actions}` artifact).
3. **Lints**: `lintConsumerManifest` (group exists in the corpus, serves the
   slot/element surface, declares the style/variant; script variants exist) and
   `lintConsumerNames` (every code name is registered).
4. **Exports**: the module is re-exported from `index.ts` and the explicit
   `ags-platform/ports/consumer-manifest` subpath; the exports gate covers it.
5. **Legacy**: `ports/icon-consumers.ts` stays as the deprecated declaration for
   the deployed bench/engine until the migration; nothing breaks.
6. **Projection**: once `dotfiles-assets v1.5.0` exists, regenerate the vendored
   `icons.json` byte-for-byte from that tag and update the shipped-projection
   tests (111 rows, nine multi-surface families, 27 groups, canonical template
   paths, zero ink pins). Keep the v2 gate (v3 rejected).
7. **Release**: annotated `v1.9.0`, merged/pushed; the composition pin value is
   reported, not edited here.

Out of scope: app call sites / bar manifest authoring, the bench UI, the corpus
itself, and every composition pin.

## Acceptance

- [x] `ports/consumer-manifest.ts` exports the typed manifest, slot, panel,
  element catalog, script, registry and issue contracts; no `gi://`/`ags` import.
- [x] `readConsumerManifest` refuses duplicate slot/panel/element ids, a slot
  with both `state` and `variant`, a trigger to a missing slot/element, an
  unknown element kind, unknown keys, an unresolved/cyclic parent, and a
  slot/inline binding that names both forms.
- [x] `lintConsumerManifest` refuses a missing group, a wrong surface, an
  undeclared style, an undeclared literal variant, and a missing script variant.
- [x] `readConsumerRegistry` validates the four string buckets; `lintConsumerNames`
  refuses an unregistered state/value/condition/action name (including a panel's
  `visibleWhen` and trigger `open` flag).
- [x] `index.ts` and `package.json` expose the new module; `tests/exports.test.ts`
  asserts the subpath resolves.
- [x] `ports/icon-consumers.ts` is marked LEGACY/`@deprecated` and its tests pass
  unchanged.
- [x] `icons.json` is the exact `dotfiles-assets v1.5.0` projection: 28,173 bytes,
  sha256 `fb91d5890e72ac1ed852445dba2526149ac7feb55827735128c66cc21506d76a`.
- [x] The shipped-projection tests assert 27 groups / 111 rows, the actual
  multi-surface set (`battery`, `bluetooth`, `brightness`, `media`, `microphone`,
  `power-menu`, `settings`, `volume`, `wifi`), the wifi bare/badge family with
  four signal states, canonical `<group>/<state>/<style>/icon.svg` paths, and
  zero `COLOR_FOREGROUND`/`COLOR_JOIN` pins.
- [x] `make test exports typecheck-tests typecheck` green; annotated `v1.9.0`,
  merged and pushed; `v1.8.2` never moved.

## Evidence / verify

Run from `.worktrees/REQ-154/`, branch
`ticket/REQ-154-consumer-manifest-v1`, base `2109e8b` (main, `v1.8.2`).

| Claim | Command | Result |
| --- | --- | --- |
| Projection is byte-exact | `git show v1.5.0:icons/mappings/icons.yaml \| python3 -c '<projection>'` then `sha256sum`/`wc -c` | `28173` bytes; `fb91d5890e72ac1ed852445dba2526149ac7feb55827735128c66cc21506d76a` |
| Full pure suite | `make test` | `tests 252 / pass 252 / fail 0`, exit 0 |
| Package/export gate | `make exports` | `tests 2 / pass 2 / fail 0`; `./ports/consumer-manifest` resolves |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| Manifest API | `node --input-type=module -e '…import("./ports/consumer-manifest.ts")…'` | 9 runtime exports: `CONSUMER_ELEMENT_KINDS`, `CONSUMER_MANIFEST_VERSION`, `CONSUMER_REGISTRY_KEYS`, `ConsumerManifestError`, `isConsumerElementKind`, `lintConsumerManifest`, `lintConsumerNames`, `readConsumerManifest`, `readConsumerRegistry` |
| Corpus shape | projection inspection | `schemaVersion 2`, 27 groups, 111 rows, 9 multi-surface families, 0 ink pins, 0 template mismatches |

## Release

- Annotated tag: `v1.9.0`
- Composition pin to report: `ags-platform: v1.9.0`
- Bar follow-up: copy the same `icons.json` bytes (28,173 bytes,
  `fb91d5890e72ac1ed852445dba2526149ac7feb55827735128c66cc21506d76a`).
