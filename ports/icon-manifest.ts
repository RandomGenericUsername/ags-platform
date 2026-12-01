/**
 * The icon consumer-manifest gate (spine AD-16/AD-21; REQ-149, REQ-152).
 *
 * `icons.json` is the artifact the AGS icon registry reads: the `schema_major`
 * projection of the `dotfiles-assets` icon corpus plus the consumer
 * declarations the runtime projects into it. Three things live here, all pure
 * so they run without GTK:
 *
 * 1. THE VERSION GATE. The artifact's reserved top-level `schemaVersion` is the
 *    manifest's `schema_major`. This consumer implements 3 (`surface` is a
 *    declared group dimension, `serves` lists every surface, `system-*` rows are
 *    retired, and `consumers` declares who paints which group where). A
 *    `schema_major 2` manifest has no consumer declarations, and a
 *    `schema_major 1` manifest has no surface declarations, so both are
 *    rejected with a named error instead of being half-read: the alternative
 *    is a registry that silently resolves the wrong ink forever.
 *
 * 2. THE CONSUMER SECTION. `consumers` is the second reserved top-level key,
 *    never a group: it is split off and validated/typed by
 *    `readIconConsumerDeclaration` (`ports/icon-consumers.ts`), so a group
 *    called `consumers` can never appear and a malformed declaration fails at
 *    import with the consumer named.
 *
 * 3. THE GROUP VIEW. `readIconGroup` validates the subset the resolution chain
 *    reads (surface / serves / styles / surface_styles / variants) and returns
 *    it typed, so the chain never touches unvalidated JSON.
 *
 * `surface_styles` (dotfiles-assets v1.1.0) is the optional per-surface style
 * map the chain applies when it picks a row: legal only on a group that
 * declares `styles`, keys are surfaces the group serves, values are declared
 * styles. The corpus also requires the selected style's rows to sit on that
 * surface and the default surface to resolve to `styles[0]`; those are the
 * corpus's to enforce (the platform trusts a gated manifest) - it enforces the
 * three rules a WRONG map would break at resolution time.
 *
 * Group fields the platform does not read (`template`, `color_mappings`,
 * `bar_mappings`, …) pass through untouched; the registry addresses
 * `bar_mappings` separately.
 */
import {
  ICON_SURFACES,
  isIconSurface,
  type IconGroup,
  type IconSurface,
  type IconVariant,
} from "./icon-source.ts"
import {
  readIconConsumerDeclaration,
  type IconConsumerDeclaration,
} from "./icon-consumers.ts"

/** The `schema_major` this consumer implements (bumped with the manifest). */
export const ICON_MANIFEST_SCHEMA_VERSION = 3

/** A manifest that fails the gate. Named so a catch can tell it from a bug. */
export class IconManifestError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "IconManifestError"
  }
}

/**
 * The gated manifest: the version, the consumer declarations and the named
 * groups. Both reserved keys (`schemaVersion`, `consumers`) are split off so
 * neither can be mistaken for a group.
 */
export interface IconManifest {
  readonly schemaVersion: number
  readonly consumers: Readonly<Record<string, IconConsumerDeclaration>>
  readonly groups: Readonly<Record<string, unknown>>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Validate the reserved `consumers` section (shape only; the surface lint
 * needs the parsed groups and runs in the registry/`lintIconConsumers`).
 * Absent is the empty map, so a bare corpus projection still gates.
 */
function readConsumers(
  value: unknown,
): Readonly<Record<string, IconConsumerDeclaration>> {
  if (value === undefined) return Object.freeze({})
  if (!isRecord(value)) {
    throw new IconManifestError(
      `icons manifest "consumers" must be an object of consumer id -> declaration`,
    )
  }
  const consumers: Record<string, IconConsumerDeclaration> = {}
  for (const [id, raw] of Object.entries(value)) {
    try {
      consumers[id] = readIconConsumerDeclaration(raw, id)
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new IconManifestError(`icons manifest "consumers": ${detail}`)
    }
  }
  return Object.freeze(consumers)
}

/**
 * Apply the version gate, validate the reserved `consumers` section and split
 * both reserved keys off the group map. Throws `IconManifestError` when the
 * artifact is not an object, has no integer version, carries a version this
 * consumer does not implement, or declares a malformed consumer.
 */
export function readIconManifest(
  data: unknown,
  expected: number = ICON_MANIFEST_SCHEMA_VERSION,
): IconManifest {
  if (!isRecord(data)) {
    throw new IconManifestError(
      `icons manifest must be a JSON object of groups plus "schemaVersion" and optional "consumers", got ${Array.isArray(data) ? "an array" : typeof data}`,
    )
  }

  const version = data.schemaVersion
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new IconManifestError(
      `icons manifest carries no integer "schemaVersion": this consumer implements schema_major ${expected}` +
        ` (a version-less or schema_major 1 manifest is retired - re-emit it with the consumer projection)`,
    )
  }
  if (version !== expected) {
    throw new IconManifestError(
      `icons manifest schemaVersion ${version} is not supported: this consumer implements schema_major ${expected}` +
        (version < expected
          ? ` (v${version} has no consumer declarations; re-emit the manifest with the schema_major ${expected} consumer projection)`
          : ` (the consumer is older than the manifest; bump ags-platform, do not downgrade the manifest)`),
    )
  }

  const consumers = readConsumers(data.consumers)
  const groups = Object.fromEntries(
    Object.entries(data).filter(
      ([name]) => name !== "schemaVersion" && name !== "consumers",
    ),
  )
  return { schemaVersion: version, consumers, groups }
}

function readServes(
  value: unknown,
  surface: IconSurface,
  where: string,
): readonly IconSurface[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.length === 0) {
    throw new IconManifestError(
      `${where}: "serves" must be a non-empty array of surfaces when present`,
    )
  }
  const serves: IconSurface[] = []
  for (const entry of value) {
    if (!isIconSurface(entry)) {
      throw new IconManifestError(
        `${where}: "serves" names ${JSON.stringify(entry)}, not one of ${ICON_SURFACES.join(", ")}`,
      )
    }
    if (serves.includes(entry)) {
      throw new IconManifestError(
        `${where}: "serves" lists ${entry} twice`,
      )
    }
    serves.push(entry)
  }
  if (!serves.includes(surface)) {
    throw new IconManifestError(
      `${where}: "serves" [${serves.join(", ")}] omits the group's own surface "${surface}"`,
    )
  }
  return serves
}

function readStyles(
  value: unknown,
  where: string,
): readonly string[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.length === 0) {
    throw new IconManifestError(
      `${where}: "styles" must be a non-empty array of style names when present`,
    )
  }
  const styles: string[] = []
  for (const entry of value) {
    if (typeof entry !== "string" || entry.length === 0) {
      throw new IconManifestError(
        `${where}: "styles" names ${JSON.stringify(entry)}, not a non-empty style name`,
      )
    }
    if (styles.includes(entry)) {
      throw new IconManifestError(
        `${where}: "styles" lists ${JSON.stringify(entry)} twice`,
      )
    }
    styles.push(entry)
  }
  return styles
}

function readSurfaceStyles(
  value: unknown,
  served: readonly IconSurface[],
  styles: readonly string[] | undefined,
  where: string,
): Readonly<Partial<Record<IconSurface, string>>> | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) {
    throw new IconManifestError(
      `${where}: "surface_styles" must be an object of surface -> style`,
    )
  }
  if (!styles) {
    throw new IconManifestError(
      `${where}: "surface_styles" is declared but the group has no "styles" axis`,
    )
  }

  const surfaceStyles: Partial<Record<IconSurface, string>> = {}
  for (const [key, style] of Object.entries(value)) {
    if (!isIconSurface(key)) {
      throw new IconManifestError(
        `${where}: "surface_styles" names ${JSON.stringify(key)}, not one of ${ICON_SURFACES.join(", ")}`,
      )
    }
    if (!served.includes(key)) {
      throw new IconManifestError(
        `${where}: "surface_styles" names surface "${key}", which the group does not serve [${served.join(", ")}]`,
      )
    }
    if (typeof style !== "string" || !styles.includes(style)) {
      throw new IconManifestError(
        `${where}: "surface_styles" maps "${key}" to ${JSON.stringify(style)}, not one of the declared styles [${styles.join(", ")}]`,
      )
    }
    surfaceStyles[key] = style
  }
  return surfaceStyles
}

function readVariants(
  value: unknown,
  serves: readonly IconSurface[] | undefined,
  styles: readonly string[] | undefined,
  where: string,
): readonly IconVariant[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new IconManifestError(
      `${where}: "variants" must be a non-empty array`,
    )
  }

  const variants: IconVariant[] = []
  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new IconManifestError(`${where}: a variant must be an object`)
    }
    const name = entry.name
    if (typeof name !== "string" || name.length === 0) {
      throw new IconManifestError(
        `${where}: a variant has no non-empty "name"`,
      )
    }
    const output = entry.output
    if (typeof output !== "string" || output.length === 0) {
      throw new IconManifestError(
        `${where}: variant "${name}" has no non-empty "output"`,
      )
    }
    if (/[/\\]/.test(output) || output.includes("..")) {
      throw new IconManifestError(
        `${where}: variant "${name}" output ${JSON.stringify(output)} is not a bare file name`,
      )
    }
    if (variants.some((variant) => variant.name === name)) {
      throw new IconManifestError(
        `${where}: variant "${name}" is declared twice`,
      )
    }

    const override = entry.surface
    if (override !== undefined) {
      if (!isIconSurface(override)) {
        throw new IconManifestError(
          `${where}: variant "${name}" surface ${JSON.stringify(override)} is not one of ${ICON_SURFACES.join(", ")}`,
        )
      }
      if (serves && !serves.includes(override)) {
        throw new IconManifestError(
          `${where}: variant "${name}" pins surface "${override}" outside the group's serves [${serves.join(", ")}]`,
        )
      }
    }

    const state = entry.state
    if (state !== undefined && (typeof state !== "string" || state.length === 0)) {
      throw new IconManifestError(
        `${where}: variant "${name}" has a non-string or empty "state"`,
      )
    }

    const style = entry.style
    if (style !== undefined && (typeof style !== "string" || style.length === 0)) {
      throw new IconManifestError(
        `${where}: variant "${name}" has a non-string or empty "style"`,
      )
    }
    if (styles && style === undefined) {
      throw new IconManifestError(
        `${where}: variant "${name}" must declare a "style" from the group's [${styles.join(", ")}]`,
      )
    }
    if (styles && style !== undefined && !styles.includes(style)) {
      throw new IconManifestError(
        `${where}: variant "${name}" style "${style}" is not one of the group's declared styles [${styles.join(", ")}]`,
      )
    }

    variants.push({
      name,
      output,
      ...(state === undefined ? {} : { state }),
      ...(style === undefined ? {} : { style }),
      ...(override === undefined ? {} : { surface: override }),
    })
  }
  return variants
}

/**
 * Validate and type the subset of a group entry the resolution chain reads.
 * Throws `IconManifestError` naming the group on any violation.
 */
export function readIconGroup(value: unknown, name: string): IconGroup {
  const where = `icons manifest group ${JSON.stringify(name)}`
  if (!isRecord(value)) {
    throw new IconManifestError(`${where} must be an object`)
  }

  const surface = value.surface
  if (!isIconSurface(surface)) {
    throw new IconManifestError(
      `${where}: "surface" is ${surface === undefined ? "missing" : JSON.stringify(surface)}, expected one of ${ICON_SURFACES.join(", ")}`,
    )
  }

  const serves = readServes(value.serves, surface, where)
  const styles = readStyles(value.styles, where)
  const surfaceStyles = readSurfaceStyles(
    value.surface_styles,
    serves ?? [surface],
    styles,
    where,
  )
  const variants = readVariants(value.variants, serves, styles, where)

  return {
    surface,
    variants,
    ...(serves === undefined ? {} : { serves }),
    ...(styles === undefined ? {} : { styles }),
    ...(surfaceStyles === undefined ? {} : { surface_styles: surfaceStyles }),
  }
}
