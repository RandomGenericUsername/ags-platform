---
id: REQ-156
title: "Consumer slot spot: group runtime modes of one visual place"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-156/
branch: ticket/REQ-156-consumer-slot-spot
---

# Consumer slot spot: group runtime modes of one visual place

## Requirement

A visual spot can have several runtime modes: the bar's Network switches between
`wifi`, `wifi-status` and `ethernet`, declared as three slots. The Consumers
view currently lists them as three separate spots. The manifest needs an
optional grouping field so the UI can show one spot with modes.

`ConsumerSlot.spot?: string`:

- Slots with the same `spot` are modes of one visual place.
- Absent → the slot is its own spot, keyed by its id.
- When present, a non-empty string; no uniqueness constraint (the value is
  shared by modes).
- `spot` is an accepted slot key; every other unknown key is still refused.

Out of scope: the Consumers UI itself, the bar manifest authoring, and every
composition pin.

## Acceptance

- [x] `ConsumerSlotBase` carries `spot?: string`; the slot reader accepts it and
  `SLOT_KEYS` includes it.
- [x] Three slots sharing `spot: "network"` read and round-trip; an unspotted
  slot is unchanged and remains its own place.
- [x] `null`, a number, a boolean, an object, an empty string and a
  whitespace-only string are refused with a `ConsumerManifestError` naming
  `"spot"`.
- [x] The existing manifest fixtures and lints are unchanged and pass.
- [x] `make test exports typecheck-tests typecheck` green; annotated `v1.9.2`,
  merged and pushed; `v1.9.1` never moved.

## Evidence / verify

Run from `.worktrees/REQ-156/`, branch `ticket/REQ-156-consumer-slot-spot`, base
`9f00d4b` (main, `v1.9.1`).

| Claim | Command | Result |
| --- | --- | --- |
| Manifest suite | `node --test tests/consumer-manifest.test.ts` | `tests 19 / pass 19 / fail 0` (2 new) |
| Full pure suite | `make test` | `tests 263 / pass 263 / fail 0`, exit 0 |
| Package/export gate | `make exports` | `tests 2 / pass 2 / fail 0` |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |

## Release

- Annotated tag: `v1.9.2`
- Composition pin to report: `ags-platform: v1.9.2`
