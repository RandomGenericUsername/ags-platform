/**
 * The icon consumer-manifest gate (spine AD-16/AD-21; REQ-149).
 *
 * `icons.json` is the artifact the AGS icon registry reads: the `schema_major`
 * projection of the `dotfiles-assets` icon corpus. Two things live here, both
 * pure so they run without GTK:
 *
 * 1. THE VERSION GATE. The artifact's reserved top-level `schemaVersion` is the
 *    corpus's `schema_major`. This consumer implements 2 (`surface` is a
 *    declared group dimension, `serves` lists every surface, `system-*` rows are
 *    retired). A `schema_major 1` manifest has no surface declarations, so it
 *    is rejected with a named error instead of being half-read: the alternative
 *    is a registry that silently resolves the wrong ink forever.
 *
 * 2. THE GROUP VIEW. `readIconGroup` validates the subset the resolution chain
 *    reads (surface / serves / variants) and returns it typed, so the chain
 *    never touches unvalidated JSON.
 *
 * Group fields the platform does not read (`template`, `color_mappings`,
 * `bar_mappings`, `styles`, …) pass through untouched; the registry addresses
 * `bar_mappings` separately.
 */
import {
  ICON_SURFACES,
  isIconSurface,
  type IconGroup,
  type IconSurface,
  type IconVariant,
} from "./icon-source.ts"

/** The `schema_major` this consumer implements (bumped with the corpus). */
export const ICON_MANIFEST_SCHEMA_VERSION = 2

/** A manifest that fails the gate. Named so a catch can tell it from a bug. */
export class IconManifestError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "IconManifestError"
  }
}

/** The gated manifest: the version plus the named groups (version split off). */
export interface IconManifest {
  readonly schemaVersion: number
  readonly groups: Readonly<Record<string, unknown>>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Apply the version gate and split the reserved `schemaVersion` key off the
 * group map. Throws `IconManifestError` when the artifact is not an object, has
 * no integer version, or carries a version this consumer does not implement.
 */
export function readIconManifest(
  data: unknown,
  expected: number = ICON_MANIFEST_SCHEMA_VERSION,
): IconManifest {
  if (!isRecord(data)) {
    throw new IconManifestError(
      `icons manifest must be a JSON object of groups plus "schemaVersion", got ${Array.isArray(data) ? "an array" : typeof data}`,
    )
  }

  const version = data.schemaVersion
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new IconManifestError(
      `icons manifest carries no integer "schemaVersion": this consumer implements schema_major ${expected}` +
        ` (a version-less or schema_major 1 manifest is retired - re-emit it from dotfiles-assets v1.0.0)`,
    )
  }
  if (version !== expected) {
    throw new IconManifestError(
      `icons manifest schemaVersion ${version} is not supported: this consumer implements schema_major ${expected}` +
        (version < expected
          ? ` (v${version} has no surface declarations; re-emit the manifest from dotfiles-assets v1.0.0)`
          : ` (the consumer is older than the corpus; bump ags-platform, do not downgrade the manifest)`),
    )
  }

  const groups = Object.fromEntries(
    Object.entries(data).filter(([name]) => name !== "schemaVersion"),
  )
  return { schemaVersion: version, groups }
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

function readVariants(
  value: unknown,
  serves: readonly IconSurface[] | undefined,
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

    variants.push(
      override === undefined
        ? { name, output }
        : { name, output, surface: override },
    )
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
  const variants = readVariants(value.variants, serves, where)

  return serves === undefined
    ? { surface, variants }
    : { surface, serves, variants }
}
