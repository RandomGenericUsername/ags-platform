---
id: REQ-150
title: "Per-surface style resolution: surface_styles in the icon manifest gate and chain"
kind: requirement
status: in-progress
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

- [ ] `readIconGroup` accepts a valid `surface_styles` map and returns it typed;
      a styles-less group carrying it, an unserved/unknown surface key, and an
      undeclared style value each throw `IconManifestError` naming the group.
- [ ] The chain resolves `bluetooth` to the rune row on `wallpaper` and the
      badge row on `dark-glass`; a styled group without `surface_styles`
      resolves `styles[0]`; unstyled groups are unchanged.
- [ ] `icons.json` is the `schema_major 2` projection of `dotfiles-assets
      v1.1.0`: 132 rows, `styles`/`surface_styles`/row `state`/`style` carried,
      same byte format, accepted by the in-repo gate.
- [ ] Wrong-surface blanking and `@surface` naming tests still pass.
- [ ] `make gates` (test, exports, typecheck-tests, typecheck) green.
- [ ] Annotated MINOR tag; branch merged to `main`; pin value reported.
