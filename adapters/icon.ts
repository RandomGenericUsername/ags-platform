import { registry } from "./icon-registry"
import {
  explainIconSource,
  type IconProvider,
  type IconRef,
  type IconResolution,
  type IconSource,
} from "../ports/icon-source"

/**
 * The icon contract's public facade (spine AD-4, AD-7; REQ-149).
 *
 * The pure contract — `IconSource`, `IconProvider`, `IconRef`, the constructors
 * and the resolution chain — lives in `../ports/icon-source` so it is
 * unit-testable without GTK. This file binds it to the real manifest registry: it adapts
 * `registry` to the `IconProvider` port and exposes `resolveIcon` for callers.
 *
 * The re-exports are EXPLICIT (not `export *`): the per-app symbol gate
 * (`ags-symbol-check.mjs`) resolves a named import against the exporting
 * module's source, and it does not follow a star re-export.
 */
export {
  explainIconSource,
  iconArtifactName,
  iconByStateKey,
  iconByVariant,
  iconGroupSurfaces,
  iconRowForSurface,
  iconStyleForSurface,
  iconVariantServes,
  resolveIconSource,
} from "../ports/icon-source"
export type {
  IconBarMapping,
  IconBlankReason,
  IconGroup,
  IconProvider,
  IconRef,
  IconResolution,
  IconSource,
  IconSurface,
  IconVariant,
} from "../ports/icon-source"

/**
 * The manifest registry as an `IconProvider`. `registry.resolve` returns a bare
 * path (or null); the port answers with the tagged union, so the file case keeps
 * the current path-returning behavior (AD-4). The surface travels through the
 * port: the registry derives `<stem>@<surface>.svg` for multi-surface groups.
 */
export const registryProvider: IconProvider = {
  barMappings: (group) => registry.getBarMappings(group),
  group: (group) => registry.getGroup(group),
  resolve: (group, surface, variant) => {
    const path = registry.resolve(group, surface, variant)
    return path ? { kind: "file", path } : null
  },
}

/**
 * Resolve an `IconRef` through the one chain (AD-7, REQ-149), or null (blank)
 * when the group/variant has no art and no fallback covers it. A blank renders
 * nothing rather than throwing.
 *
 * A WRONG-SURFACE blank is loud: it warns once per resolution, naming the group,
 * the surface and the state key, because the caller declared a surface the
 * group does not serve (a bar glyph asked to sit on a panel surface). Ordinary
 * blanks (`no-state-key`, `no-artifact`) stay silent — they are normal states.
 */
export function resolveIcon<S>(ref: IconRef<S>, state: S): IconSource | null {
  const resolution: IconResolution = explainIconSource(registryProvider, ref, state)
  if (!resolution.ok && resolution.reason === "wrong-surface") {
    console.warn(
      `ags-platform icons: group "${ref.group}" does not serve the "${ref.surface}" surface` +
        (resolution.key === null ? "" : ` (state key "${resolution.key}")`) +
        "; nothing drawn - fix the IconRef surface, not the manifest",
    )
  }
  return resolution.source
}
