---
id: REQ-150
title: "Per-surface style resolution: surface_styles in the icon manifest gate and chain"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-150/
branch: ticket/REQ-150-icon-surface-styles
---

# Per-surface style resolution: `surface_styles` in the icon manifest gate and chain

## Requirement

`dotfiles-assets v1.1.0` added an OPTIONAL per-group `surface_styles` map
(surface -> declared style) and regrouped `bluetooth` into ONE category with
`styles: [rune, badge]` and `surface_styles: {wallpaper: rune, dark-glass: badge}`.
`schema_major` stays `2`. The corpus contract states the consumer's resolution:

```text
style = surface_styles[surface] if present, else styles[0]   (when styles declared)
row   = (state, style)
```

`bar_mappings.states` still resolves a state to the default-style row and never
changes. `ags-platform` (REQ-149 chain) MUST:

- Accept the optional `surface_styles` field in `ports/icon-manifest.ts` with
  the corpus rules that are the consumer's to enforce: legal only on a group
  that declares `styles`; every key a surface the group serves; every value a
  declared style. `ICON_MANIFEST_SCHEMA_VERSION` stays `2`.
- Apply the per-surface style step in the one chain (`ports/icon-source.ts`,
  adapted by `adapters/icon-registry.ts` and re-exported by `adapters/icon.ts`
  and `index.ts`): state key -> `bar_mappings.states` -> state -> the row for
  `(state, style = surface_styles[surface] ?? styles[0])` -> artifact. A group
  without a style axis resolves the row directly, as today. Wrong-surface
  blanking and the `<stem>@<surface>.svg` naming rule are unchanged; `IconRef`
  does not change.
- Regenerate the in-repo `icons.json` projection from `dotfiles-assets v1.1.0`
  (`schemaVersion: 2`, 132 rows, `surface_styles` preserved, same serialization
  format) so the shipped manifest passes this repo's own gate.
- Cover it: bluetooth resolves the rune row on `wallpaper` and the badge row on
  `dark-glass`; a styled group with no `surface_styles` resolves `styles[0]`;
  the gate refuses an unknown/unserved surface, an undeclared style, and a
  `surface_styles` map on a group with no `styles`. Every existing test stays
  green.

Out of scope: the corpus (read-only here), the runtime producer, the bar's call
sites, and every composition pin (reported, not edited).

## Acceptance

- [x] `readIconGroup` accepts a valid `surface_styles` map and returns it typed;
      a styles-less group carrying it, an unserved/unknown surface key, and an
      undeclared style value each throw `IconManifestError` naming the group.
- [x] The chain resolves `bluetooth` to the rune row on `wallpaper` and the
      badge row on `dark-glass`; a styled group without `surface_styles`
      resolves `styles[0]`; unstyled groups are unchanged.
- [x] `icons.json` is the `schema_major 2` projection of `dotfiles-assets
      v1.1.0`: 132 rows, `styles`/`surface_styles`/row `state`/`style` carried,
      same byte format, accepted by the in-repo gate.
- [x] Wrong-surface blanking and `@surface` naming tests still pass.
- [x] `make gates` (test, exports, typecheck-tests, typecheck) green.
- [x] Annotated MINOR tag; branch merged to `main`; pin value reported.

## Evidence / verify

Run from `.worktrees/REQ-150/`, branch
`ticket/REQ-150-icon-surface-styles`, base `b720b41` (main, `v1.3.0`).

| Claim | Command | Result |
| --- | --- | --- |
| Full pure suite | `make test` | `tests 159 / pass 159 / fail 0`, exit 0 (was 151; +8) |
| Package/export gate | `make exports` | `2 pass / 0 fail`, exit 0 |
| Pure test typecheck | `make typecheck-tests` | `OK: 0 errors in the pure test suite`, exit 0 |
| Local desktop typecheck | `make typecheck` | `OK: 0 errors in the ags-platform tree`; 7 tolerated `/usr/share/ags/js` errors, exit 0 |
| All local gates | `make gates` | exit 0 |
| Bluetooth resolution on the SHIPPED manifest | `node /tmp/opencode/req150/chain.mjs` | `style(wallpaper)=rune` -> `bluetooth-on@wallpaper.svg`, `bluetooth-off@wallpaper.svg`; `style(dark-glass)=badge` -> `bluetooth-on-badge@dark-glass.svg`, `bluetooth-off-badge@dark-glass.svg`; `style(solid)=rune` -> `BLANK reason=wrong-surface` |
| styles[0] fallback on the shipped manifest | same script | `group=network styles=["default","bold","rounded"] surface_styles=undefined`; `wallpaper wifi-full -> wifi-full-default.svg` |
| Gate refusals | `node --test tests/icon-manifest.test.ts` | 12 pass, including: `"surface_styles" names "chrome", not one of ...`; `names surface "solid", which the group does not serve [wallpaper, dark-glass]`; `maps "wallpaper" to "flat", not one of the declared styles [rune, badge]`; `... has no "styles" axis`; variant style not declared / missing |
| Chain coverage | `node --test tests/icon-source.test.ts` | 11 pass, including bluetooth rune/badge per surface, direct-ref style step, `styles[0]` fallback, unchanged wrong-surface and `@surface` naming |
| Shipped manifest provenance | `python3` projection of `dotfiles-assets` `v1.1.0` `icons/mappings/icons.yaml` with `json.dumps(indent=2, sort_keys=True)` + newline | 23 groups / 132 rows; `bluetooth.surface_styles = {'wallpaper': 'rune', 'dark-glass': 'badge'}`; re-serialising `icons.json` reproduces it byte-for-byte |
| Format unchanged | round-trip check | `json.dumps(d, indent=2, sort_keys=True) + "\n" == icons.json` -> `True` |

## Commits

| Commit | Subject |
| --- | --- |
| `6048279` | `tickets: file REQ-150 per-surface icon style resolution` |
| `19f3114` | `feat(REQ-150): resolve icons by per-surface style` |
| this closeout commit | `docs(REQ-150): document per-surface styles and v1.4.0` |

## Downstream

- **`dotfiles-runtime`**: the manifest producer must copy `styles`,
  `surface_styles` and each row's `state`/`style` verbatim, or the platform gate
  rejects the produced artifact (a styled group whose rows have no `style`).
  `dotfiles-v3/scripts/sync-icons-manifest.py`'s `CARRY` tuple is still
  `("variants", "color_mappings", "bar_mappings")`; that producer edit is
  outside this repo.
- **`ags-bar`**: no call-site change for parity. `bluetooth` keeps its state
  table (`bluetooth-on` -> `bluetooth-on`), so the bar resolves the rune
  exactly as before; the badge appears only when a ref declares `dark-glass`.
- **Artifact names move for `bluetooth`**: `serves` is now
  `[wallpaper, dark-glass]`, so the multi-surface rule derives
  `bluetooth-on@wallpaper.svg` (the v1.0.0 render was `bluetooth-on.svg`). That
  is the corpus's surface dimension, not this slice: the runtime renders the
  suffixed artifacts once it consumes v1.1.0.

## Pin values (reported, not edited)

Live in `dotfiles-v3/dotfiles/provisioning/program-tuple.yaml`:

```text
ags-platform: v1.2.0
contracts: v0.14.0
dotfiles-assets: v1.0.0
```

This slice needs `ags-platform: v1.4.0`. The corpus slice (`dotfiles-assets
v1.1.0`, REQ-150 there) also needs `dotfiles-assets: v1.1.0`; `contracts` does
not move. No composition file was edited here.

## Status

Complete on `ticket/REQ-150-icon-surface-styles`, worktree
`.worktrees/REQ-150/`, base `b720b41` (main, `v1.3.0`). Closeout commit tagged
`v1.4.0` and merged fast-forward to `main`. No other-repo edit and no pin edit.
