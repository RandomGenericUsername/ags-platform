/**
 * The pure icon contract (spine AD-4, AD-7; doc 101 §4.1, §7; REQ-149).
 *
 * This module holds NO GTK and NO AGS import, so the resolution chain is
 * unit-testable without the desktop stack. `platform/adapters/icon.ts` is the
 * registry-backed facade that adapts the real manifest to this contract.
 *
 * THE SURFACE IS PART OF THE ADDRESS. An icon is `(group, surface, state key)`:
 * the group is the glyph, the surface is WHERE it sits (`wallpaper`,
 * `dark-glass`, `solid`), and the state key resolves through the group's
 * `bar_mappings.states` table to a state row. When the group declares
 * `styles`, the surface also selects WHICH drawing of that state it renders
 * (`surface_styles[surface]`, else `styles[0]`); the row is the
 * `(state, style)` cell, and its artifact is
 *
 *   multi-surface group (`serves` > 1): `<output stem>@<surface>.svg`
 *   single-surface group:               `<output stem>.svg`  (unchanged name)
 *
 * Ink selection is a RENDER-time concern: the runtime bakes the surface's ink
 * into the artifact, so the platform never paints and the ref only declares
 * WHERE the icon sits. A group that does not serve the requested surface
 * resolves to a blank with reason `wrong-surface` - never to another surface's
 * artifact, and never through the ref's fallback (a wrong-surface request must
 * be visible, not quietly papered over).
 *
 * `IconSource` is a tagged union, not a bare path: a provider may answer with a
 * FILE (the runtime's rendered SVG) or a NAME (a themed symbolic icon on a bare
 * desktop, AD-18). The renderer decides how to draw each.
 */
export type IconSource =
  | { readonly kind: "file"; readonly path: string }
  | { readonly kind: "name"; readonly name: string }

/** The surfaces an icon can sit on. Ink follows the surface at render time. */
export type IconSurface = "wallpaper" | "dark-glass" | "solid"

/** The closed surface vocabulary, in contract order. */
export const ICON_SURFACES = ["wallpaper", "dark-glass", "solid"] as const

/** Whether `value` is one of the declared surfaces. */
export function isIconSurface(value: unknown): value is IconSurface {
  return (
    typeof value === "string" &&
    (ICON_SURFACES as readonly string[]).includes(value)
  )
}

/** The subset of a `bar_mappings` entry the chain reads. */
export interface IconBarMapping {
  /** state key -> variant name. */
  readonly states: Readonly<Record<string, string>>
}

/**
 * The subset of a manifest variant the chain reads. `output` is the artifact
 * STEM: the surface suffix is derived here, not stored by hand.
 */
export interface IconVariant {
  readonly name: string
  readonly output: string
  /** The state key this row draws; defaults to `name`. */
  readonly state?: string
  /** The declared style this row draws; absent in an unstyled group. */
  readonly style?: string
  /** Per-variant surface override for art that paints its own container. */
  readonly surface?: IconSurface
}

/** The subset of a manifest group the chain reads. */
export interface IconGroup {
  /** The group's default surface (the one a bare render uses). */
  readonly surface: IconSurface
  /** Every surface the group renders on; defaults to `[surface]`. */
  readonly serves?: readonly IconSurface[]
  /**
   * The declared style axis, when one drawing per state is not enough. A row
   * is then one `(state, style)` cell; `styles[0]` is the default style.
   */
  readonly styles?: readonly string[]
  /**
   * The style a surface's bare render uses: `surface -> declared style`. A
   * surface the map does not mention takes `styles[0]`; the map never edits
   * `bar_mappings.states`, which still resolves a state to its default-style
   * row.
   */
  readonly surface_styles?: Readonly<Partial<Record<IconSurface, string>>>
  readonly variants: readonly IconVariant[]
}

/**
 * The icon provider port (AD-4, REQ-149). `resolve` is the override layer and
 * answers for ONE surface; `barMappings` is the state->variant table, and
 * `group` is the declared surface/variant view the chain validates against.
 * Both are required: a provider that cannot say which surfaces a group serves
 * cannot be asked for a surface-aware artifact.
 */
export interface IconProvider {
  /** The group's state->variant table, or null when it has none. */
  readonly barMappings: (group: string) => IconBarMapping | null
  /** The group's declared surfaces/variants, or null when it has none. */
  readonly group: (group: string) => IconGroup | null
  /** The art for a variant ON a surface, or null when the provider has none. */
  readonly resolve: (
    group: string,
    surface: IconSurface,
    variant: string,
  ) => IconSource | null
}

/**
 * A widget's icon, expressed declaratively: the manifest GROUP (the glyph
 * source), the SURFACE it sits on, plus a pure function from the domain read
 * model to a state key or variant name.
 *
 * This is the piece the bar currently repeats per widget (`getBatteryIconPath`,
 * `getNetworkIconPath`, … each re-navigating `bar_mappings.states` by hand). One
 * `IconRef` per widget means the widget never touches the manifest, the surface
 * is declared once instead of encoded in a `system-*` variant name, and the
 * runtime behavior (which state maps to which variant) is a pure, testable
 * function.
 */
export interface IconRef<S> {
  readonly group: string
  /** Where the icon sits. The ref declares it; the runtime bakes its ink. */
  readonly surface: IconSurface
  /** The state key / variant name for a state, or null when there is none. */
  readonly variant: (state: S) => string | null
  /**
   * Last-resort resolution when the provider has no table/art for the group
   * (AD-7). A single-glyph group declares an identity fallback
   * (`(v) => ({ kind: "name", name: v })`); a widget with no art returns null.
   * It is NOT consulted for a wrong-surface request: that blanks loudly.
   */
  readonly fallback?: (variant: string) => IconSource | null
}

/** An icon addressed by a DIRECT variant name (no `bar_mappings` table). */
export function iconByVariant<S>(
  group: string,
  surface: IconSurface,
  variantFn: (state: S) => string,
): IconRef<S> {
  return { group, surface, variant: (state) => variantFn(state) || null }
}

/**
 * An icon addressed by a STATE KEY, resolved through the group's
 * `bar_mappings.states` table by the resolution chain (AD-7, REQ-149). The ref
 * emits the key; the chain maps `key -> variant -> artifact` for its surface.
 */
export function iconByStateKey<S>(
  group: string,
  surface: IconSurface,
  key: (state: S) => string,
): IconRef<S> {
  return { group, surface, variant: (state) => key(state) || null }
}

/** Every surface a group renders on: its `serves`, or just its default. */
export function iconGroupSurfaces(group: IconGroup): readonly IconSurface[] {
  const serves = group.serves
  return serves && serves.length > 0 ? serves : [group.surface]
}

/**
 * The style a surface renders for this group (dotfiles-assets v1.1.0):
 * `surface_styles[surface]` when the map names it, else `styles[0]`;
 * `undefined` when the group has no style axis (the row is the variant).
 *
 * This is the style half of the row address only: `bar_mappings.states` still
 * maps a state key to the DEFAULT-style row, so the state is fixed before the
 * surface picks its drawing.
 */
export function iconStyleForSurface(
  group: IconGroup,
  surface: IconSurface,
): string | undefined {
  const styles = group.styles
  if (!styles || styles.length === 0) return undefined
  return group.surface_styles?.[surface] ?? styles[0]
}

/**
 * The row for `base`'s state in the style the surface selects. `base` is the
 * row the state table (or a direct variant ref) named; an unstyled group
 * returns it unchanged. A styled group has no row to invent for a `(state,
 * style)` cell it does not draw, so a missing cell returns `undefined` and the
 * chain treats it as an unknown variant rather than lending another style's
 * art.
 */
export function iconRowForSurface(
  group: IconGroup,
  base: IconVariant,
  surface: IconSurface,
): IconVariant | undefined {
  const style = iconStyleForSurface(group, surface)
  if (style === undefined) return base
  const state = base.state ?? base.name
  return group.variants.find(
    (entry) =>
      (entry.state ?? entry.name) === state &&
      (entry.style ?? "default") === style,
  )
}

/**
 * Whether `surface` is a legal request for this variant.
 *
 * A variant without an override renders on EVERY surface the group serves (the
 * runtime bakes that surface's ink into the artifact); an override narrows the
 * row to that one surface - it never widens it. Asking for anything else is the
 * wrong-surface blank, not a silent reuse of the default surface's art.
 */
export function iconVariantServes(
  group: IconGroup,
  variant: IconVariant,
  surface: IconSurface,
): boolean {
  if (!iconGroupSurfaces(group).includes(surface)) return false
  return variant.surface === undefined || variant.surface === surface
}

/**
 * The artifact file name for a variant on a surface (REQ-149, design §3):
 * multi-surface groups derive `<stem>@<surface>.svg` mechanically; a
 * single-surface group keeps today's unprefixed `<stem>.svg`, so external
 * consumers (wlogout's CSS) never move. A stem that already carries the
 * surface suffix is not suffixed twice.
 */
export function iconArtifactName(
  group: IconGroup,
  variant: IconVariant,
  surface: IconSurface,
): string {
  const stem = variant.output.replace(/\.svg$/i, "")
  if (iconGroupSurfaces(group).length <= 1) return `${stem}.svg`
  return stem.endsWith(`@${surface}`) ? `${stem}.svg` : `${stem}@${surface}.svg`
}

/** Why a resolution produced no source. `wrong-surface` is the loud one. */
export type IconBlankReason =
  | "no-state-key"
  | "group-unknown"
  | "variant-unknown"
  | "wrong-surface"
  | "no-artifact"

/**
 * The full outcome of one resolution. A blank carries the reason so a caller
 * (the adapter, a test, the workbench) can say WHY nothing was drawn instead of
 * guessing.
 */
export type IconResolution =
  | { readonly ok: true; readonly source: IconSource; readonly key: string }
  | {
      readonly ok: false
      readonly source: null
      readonly reason: IconBlankReason
      readonly key: string | null
    }

/**
 * The one resolution chain (AD-7, doc 101 §7, REQ-149):
 *
 *   key = ref.variant(state)
 *   1. variant = barMappings(group)?.states[key] ?? key (the default-style row)
 *   2. group = provider.group(group); no declaration -> ref.fallback(key)
 *   3. row = the (state, style) cell: state from that row, style =
 *      surface_styles[surface] ?? styles[0] (no style axis -> that row)
 *   4. row must exist and must serve ref.surface (else `wrong-surface`)
 *   5. provider.resolve(group, surface, row.name)
 *   6. ref.fallback(key) when the row/art is absent (never for a
 *      wrong surface)
 *   7. blank
 *
 * A ref that emits no variant resolves to blank: there is nothing to map and
 * nothing for a fallback to fall back TO.
 */
export function explainIconSource<S>(
  provider: IconProvider,
  ref: IconRef<S>,
  state: S,
): IconResolution {
  const key = ref.variant(state)
  if (!key) return { ok: false, source: null, reason: "no-state-key", key: null }

  const variantName = provider.barMappings(ref.group)?.states[key] ?? key
  const group = provider.group(ref.group)

  if (!group) {
    const fallback = ref.fallback?.(key) ?? null
    return fallback
      ? { ok: true, source: fallback, key }
      : { ok: false, source: null, reason: "group-unknown", key }
  }

  const base = group.variants.find((entry) => entry.name === variantName)
  if (!base) {
    const fallback = ref.fallback?.(key) ?? null
    return fallback
      ? { ok: true, source: fallback, key }
      : { ok: false, source: null, reason: "variant-unknown", key }
  }

  // The state table fixed the state; the surface selects the style. A missing
  // (state, style) cell is an unknown row, never another style's art.
  const variant = iconRowForSurface(group, base, ref.surface)
  if (!variant) {
    const fallback = ref.fallback?.(key) ?? null
    return fallback
      ? { ok: true, source: fallback, key }
      : { ok: false, source: null, reason: "variant-unknown", key }
  }

  // A wrong-surface request is a LOUD blank: no other surface's artifact and
  // no fallback, so a panel asking for the wallpaper ink can never paint it.
  if (!iconVariantServes(group, variant, ref.surface)) {
    return { ok: false, source: null, reason: "wrong-surface", key }
  }

  const source = provider.resolve(ref.group, ref.surface, variant.name)
  if (source) return { ok: true, source, key }

  const fallback = ref.fallback?.(key) ?? null
  return fallback
    ? { ok: true, source: fallback, key }
    : { ok: false, source: null, reason: "no-artifact", key }
}

/** `explainIconSource`, source-only: the chain's historical return shape. */
export function resolveIconSource<S>(
  provider: IconProvider,
  ref: IconRef<S>,
  state: S,
): IconSource | null {
  return explainIconSource(provider, ref, state).source
}
