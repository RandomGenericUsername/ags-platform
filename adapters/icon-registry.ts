import GLib from "gi://GLib?version=2.0"
import iconsData from "../icons.json"
import {
  iconArtifactName,
  iconVariantServes,
  type IconGroup,
  type IconSurface,
} from "../ports/icon-source"
import {
  readIconGroup,
  readIconManifest,
  type IconManifest,
} from "../ports/icon-manifest"
import {
  assertIconConsumers,
  iconConsumerAllows,
  type IconConsumerDeclaration,
} from "../ports/icon-consumers"

interface Variant {
  name: string
  template: string
  output: string
  state?: string
  style?: string
  surface?: IconSurface
}

interface BarMapping {
  widget: string
  icon_size: number
  states: Record<string, string>
}

interface IconGroupEntry {
  surface: IconSurface
  serves?: IconSurface[]
  styles?: string[]
  surface_styles?: Partial<Record<IconSurface, string>>
  color_mappings: Record<string, string>
  variants: Variant[]
  bar_mappings?: BarMapping
}

/**
 * The generated manifest is the group map PLUS the artifact's reserved
 * `schemaVersion` and `consumers` sections (spine AD-16/AD-21; REQ-149,
 * REQ-152). Both reserved keys are split off by the gate so `getBarMappings`/
 * `resolve`/`hasGroup` read only named groups and can never mistake either for
 * one. The bar's build-time `import icons.json` is this same artifact (a
 * bundling detail), not a second source.
 *
 * THE VERSION GATE (REQ-149/REQ-152): this consumer implements schema_major 3,
 * where `surface`/`serves` are declared per group AND `consumers` declares who
 * paints which group on which surface. A schema_major 2 manifest (no consumer
 * declarations) or a schema_major 1 manifest (no surface declarations) throws
 * `IconManifestError` at import time - loudly, at startup - instead of
 * resolving pre-surface variant names or unchecked call sites forever.
 */
const manifest: IconManifest = readIconManifest(iconsData)

/** The artifact's schema version (post-gate: always `ICON_MANIFEST_SCHEMA_VERSION`). */
export const manifestSchemaVersion: number = manifest.schemaVersion

/**
 * EVERY group is validated eagerly: the surface chain must never meet a group
 * that has no `surface` half-way through a paint. A bad manifest fails at
 * import with the group named.
 */
const groups = new Map<string, IconGroup>()
for (const [name, raw] of Object.entries(manifest.groups)) {
  groups.set(name, readIconGroup(raw, name))
}

/**
 * THE CONSUMER LINT is eager too: every declared consumer category is checked
 * against the parsed groups, so a wallpaper-only group in a `panel` category
 * (or an unknown group) fails at import instead of letting the workbench paint
 * the wrong ink. The declarations are read-only data; the registry only
 * answers them.
 */
const consumers: Readonly<Record<string, IconConsumerDeclaration>> =
  manifest.consumers
assertIconConsumers(consumers, groups)

/** The raw entries, for the fields the chain does not read (`bar_mappings`). */
const entries = manifest.groups as Readonly<Record<string, IconGroupEntry>>

const stateDir =
  GLib.getenv("XDG_STATE_HOME") ||
  `${GLib.get_home_dir()}/.local/state`

const RUNTIME_ICONS_DIR = `${stateDir}/dotfiles/current/icons`

class IconRegistry {
  getBarMappings(group: string): BarMapping | null {
    return entries[group]?.bar_mappings ?? null
  }

  /**
   * The group's declared surfaces/styles/variants, or null when it is unknown.
   * `styles`/`surface_styles` are carried so the port chain can select the row
   * a surface renders (`surface_styles[surface] ?? styles[0]`); `resolve` below
   * is then asked for that row's artifact by name.
   */
  getGroup(group: string): IconGroup | null {
    return groups.get(group) ?? null
  }

  /**
   * The rendered artifact for a variant ON a surface, or null.
   *
   * The surface is validated here as well as in the port chain: a group that
   * does not serve the requested surface returns null and can never be handed
   * another surface's file (a wrong-surface paint is the failure mode REQ-149
   * removes).
   */
  resolve(
    group: string,
    surface: IconSurface,
    variant: string,
  ): string | null {
    const groupData = groups.get(group)
    if (!groupData) return null

    const variantEntry = groupData.variants.find((v) => v.name === variant)
    if (!variantEntry) return null

    if (!iconVariantServes(groupData, variantEntry, surface)) return null

    const artifact = iconArtifactName(groupData, variantEntry, surface)
    const runtimePath = `${RUNTIME_ICONS_DIR}/${artifact}`
    if (GLib.file_test(runtimePath, GLib.FileTest.EXISTS)) return runtimePath

    return null
  }

  hasGroup(group: string): boolean {
    return groups.has(group)
  }

  hasVariant(group: string, variant: string): boolean {
    const groupData = groups.get(group)
    if (!groupData) return false
    return groupData.variants.some((v) => v.name === variant)
  }

  /**
   * Every consumer declaration in the manifest, read-only. A tool validates a
   * ref against the declaration it names; the platform never rewrites it.
   */
  getConsumers(): Readonly<Record<string, IconConsumerDeclaration>> {
    return consumers
  }

  /** One consumer's declaration, or null when the manifest does not declare it. */
  getConsumer(consumer: string): IconConsumerDeclaration | null {
    return consumers[consumer] ?? null
  }

  hasConsumer(consumer: string): boolean {
    return Object.prototype.hasOwnProperty.call(consumers, consumer)
  }

  /**
   * Whether `consumer` declares `(group, surface)` as one of its call sites.
   * Answers the declaration only; artifact existence stays `resolve`'s job.
   */
  consumerAllows(
    consumer: string,
    group: string,
    surface: IconSurface,
  ): boolean {
    const declaration = consumers[consumer]
    return (
      declaration !== undefined &&
      iconConsumerAllows(declaration, group, surface)
    )
  }
}

export const registry = new IconRegistry()
