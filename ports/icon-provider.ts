/**
 * The manifest-backed icon provider (REQ-153).
 *
 * `adapters/icon-registry.ts` binds ONE manifest at package build time (its own
 * vendored `icons.json`). This module is the runtime half of that binding,
 * ported from the bar's proven implementation (`ags-bar/bar/icon-provider.ts`):
 * hand it parsed manifest data, the artifact directory and an existence
 * predicate, and it answers the platform's `IconProvider` port. The ONE chain
 * (`explainIconSource`) then runs over it, so an app's resolution rules are the
 * platform's rules, not a copy:
 *
 *   key -> bar_mappings.states -> (state, surface_styles[surface] ?? styles[0])
 *       -> artifact name -> file
 *
 * THE LIVE MANIFEST IS THE SOURCE. `adapters/icon-runtime.ts` reads
 * `$XDG_STATE_HOME/dotfiles/current/icons/icons.json` (the runtime-emitted
 * artifact) and builds this provider; the vendored `registryProvider` is only
 * the pre-converge fallback (AD-37/REQ-153).
 *
 * PURE: no `gi://`, no `ags` — the manifest bytes and the artifact existence
 * check are injected, so the whole chain (multi-surface names, per-surface
 * styles, the wrong-surface blank) is unit-testable on a stock runner.
 */
import {
  iconArtifactName,
  iconVariantServes,
  type IconGroup,
  type IconProvider,
  type IconSurface,
} from "./icon-source.ts"
import { readIconGroup, readIconManifest } from "./icon-manifest.ts"

/** The artifact directory plus the file check the provider resolves against. */
export interface ManifestIconProviderOptions {
  /** Directory holding the rendered SVGs (`.../current/icons`). */
  readonly dir: string
  /** Whether `path` exists. Injected so this module stays pure. */
  readonly exists: (path: string) => boolean
}

/** The raw `bar_mappings.states` table of a manifest group, or none. */
function readStateTable(entry: unknown): Record<string, string> | null {
  if (entry === null || typeof entry !== "object") return null
  const mappings = (entry as { bar_mappings?: unknown }).bar_mappings
  if (mappings === null || typeof mappings !== "object") return null
  const states = (mappings as { states?: unknown }).states
  if (states === null || typeof states !== "object" || Array.isArray(states)) {
    return null
  }
  const table: Record<string, string> = {}
  for (const [key, value] of Object.entries(states)) {
    if (typeof value === "string") table[key] = value
  }
  return table
}

/** Strip one trailing slash so `<dir>/<artifact>` never doubles it. */
function normalizeDir(dir: string): string {
  return dir.endsWith("/") ? dir.slice(0, -1) : dir
}

/**
 * Build the `IconProvider` for a parsed manifest.
 *
 * Every group is validated EAGERLY (`readIconGroup`), the same fail-fast rule
 * the registry applies: a group without a declared surface must throw here, at
 * load, and not half-way through a paint. `readIconManifest` applies the v2
 * version gate, so a retired `schema_major 1` artifact is rejected by name
 * rather than silently half-read.
 *
 * `resolve` answers a FILE only when the artifact exists; a missing render is a
 * blank (the widget draws nothing), never a broken image path. A variant that
 * does not serve the requested surface is also null — never another surface's
 * file.
 */
export function createManifestIconProvider(
  data: unknown,
  options: ManifestIconProviderOptions,
): IconProvider {
  const manifest = readIconManifest(data)

  const groups = new Map<string, IconGroup>()
  for (const [name, raw] of Object.entries(manifest.groups)) {
    groups.set(name, readIconGroup(raw, name))
  }

  const dir = normalizeDir(options.dir)

  return {
    barMappings: (group) => {
      const states = readStateTable(manifest.groups[group])
      return states === null ? null : { states }
    },
    group: (group) => groups.get(group) ?? null,
    resolve: (group, surface, variant) => {
      const groupData = groups.get(group)
      if (!groupData) return null
      const row = groupData.variants.find((entry) => entry.name === variant)
      if (!row) return null
      if (!iconVariantServes(groupData, row, surface)) return null
      const path = `${dir}/${iconArtifactName(groupData, row, surface)}`
      return options.exists(path) ? { kind: "file", path } : null
    },
  }
}

/**
 * The artifact file name a variant resolves to on a surface, without touching
 * the filesystem — the naming half of `resolve`, for tests and install gates.
 * `null` when the group/row does not exist or does not serve the surface.
 *
 * A multi-surface group names `<stem>@<surface>.svg`; a single-surface group
 * keeps the bare `<stem>.svg` (wlogout's CSS never moves). A stem that already
 * carries the surface suffix is not suffixed twice.
 */
export function manifestArtifactName(
  data: unknown,
  group: string,
  surface: IconSurface,
  variant: string,
): string | null {
  const manifest = readIconManifest(data)
  const raw = manifest.groups[group]
  if (raw === undefined) return null
  const groupData = readIconGroup(raw, group)
  const row = groupData.variants.find((entry) => entry.name === variant)
  if (!row || !iconVariantServes(groupData, row, surface)) return null
  return iconArtifactName(groupData, row, surface)
}
