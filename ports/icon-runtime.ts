/**
 * The runtime icon source (REQ-153).
 *
 * Every app should read the LIVE manifest the runtime emits at
 * `$XDG_STATE_HOME/dotfiles/current/icons/icons.json`, not the projection
 * vendored into this package. A vendored copy goes stale the moment the corpus
 * adds a group (BUG-003: the stale projection blanked 207 resolutions), so the
 * bundled `registryProvider` is only the pre-converge fallback.
 *
 * This module is the PURE half: it takes the manifest bytes through an injected
 * `readManifest` and the artifact existence through `exists`, builds the
 * `IconProvider` (`createManifestIconProvider`) and runs the ONE resolution
 * chain. `adapters/icon-runtime.ts` is the GLib binding, the module-scoped
 * cache and the `console.warn` sink.
 *
 * FAILURE POLICY. A missing, unreadable, unparseable or invalid manifest is
 * never thrown and never blanks the desktop: the caller's fallback is returned
 * and `warn` is called ONCE per construction with the path and the exact
 * reason. Construct once per process (the adapter caches), not per paint; the
 * warning is a construction fact, not a resolve fact.
 *
 * PURE: no `gi://`, no `ags`.
 */
import {
  explainIconSource,
  type IconProvider,
  type IconRef,
  type IconResolution,
  type IconSource,
  type IconSurface,
} from "./icon-source.ts"
import { createManifestIconProvider } from "./icon-provider.ts"

/** The result of reading one runtime manifest artifact. */
export type RuntimeManifestRead =
  | { readonly ok: true; readonly text: string }
  | {
      readonly ok: false
      /** Why the artifact could not be read ("not found", an I/O reason, …). */
      readonly reason: string
    }

/** Everything the pure runtime source needs from its host. */
export interface RuntimeIconCoreOptions {
  /** The live manifest path (`.../current/icons/icons.json`). */
  readonly manifestPath: string
  /** Artifact directory; defaults to the manifest's own directory. */
  readonly dir?: string
  /** What to answer when the live manifest is absent/invalid. */
  readonly fallback: IconProvider
  /** Read one artifact; never throws (a read failure is `{ ok: false }`). */
  readonly readManifest: (path: string) => RuntimeManifestRead
  /** Whether a rendered artifact exists. */
  readonly exists: (path: string) => boolean
  /** Report the one fallback reason. The adapter passes `console.warn`. */
  readonly warn: (message: string) => void
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Minimal pure dirname (no `node:path`; ports stay host-agnostic). */
function dirname(path: string): string {
  const trimmed = path.replace(/\/+$/, "")
  const index = trimmed.lastIndexOf("/")
  return index <= 0 ? "/" : trimmed.slice(0, index)
}

/**
 * Build the live-manifest `IconProvider`, or the fallback when the artifact is
 * absent/unreadable/invalid.
 *
 * One warning per construction names the path and the exact reason. The
 * adapter constructs this once at module scope, so a broken runtime manifest
 * does not spam every resolution.
 */
export function createRuntimeIconProvider(
  options: RuntimeIconCoreOptions,
): IconProvider {
  const { manifestPath, fallback, warn } = options

  const read = options.readManifest(manifestPath)
  if (!read.ok) {
    warn(
      `ags-platform icons: runtime manifest "${manifestPath}" is unavailable (${read.reason}); using the bundled fallback`,
    )
    return fallback
  }

  let data: unknown
  try {
    data = JSON.parse(read.text)
  } catch (error) {
    warn(
      `ags-platform icons: runtime manifest "${manifestPath}" is not valid JSON (${describe(error)}); using the bundled fallback`,
    )
    return fallback
  }

  try {
    return createManifestIconProvider(data, {
      dir: options.dir ?? dirname(manifestPath),
      exists: options.exists,
    })
  } catch (error) {
    warn(
      `ags-platform icons: runtime manifest "${manifestPath}" is not a usable icon manifest (${describe(error)}); using the bundled fallback`,
    )
    return fallback
  }
}

/**
 * The wrong-surface warning text, or null when the resolution is fine (or is a
 * different, silent blank). Shared with `adapters/icon.ts`'s `resolveIcon` so
 * the static and runtime providers say the same thing.
 */
export function iconWrongSurfaceWarning<S>(
  ref: IconRef<S>,
  resolution: IconResolution,
): string | null {
  if (resolution.ok || resolution.reason !== "wrong-surface") return null
  return (
    `ags-platform icons: group "${ref.group}" does not serve the "${ref.surface}" surface` +
    (resolution.key === null ? "" : ` (state key "${resolution.key}")`) +
    "; nothing drawn - fix the IconRef surface, not the manifest"
  )
}

/**
 * Resolve an `IconRef` through the ONE chain on a runtime provider, or null
 * (blank). A wrong-surface blank warns; ordinary blanks stay silent. `warn` is
 * injectable so tests can capture the message.
 */
export function resolveRuntimeIcon<S>(
  ref: IconRef<S>,
  state: S,
  provider: IconProvider,
  warn: (message: string) => void = console.warn,
): IconSource | null {
  const resolution = explainIconSource(provider, ref, state)
  const warning = iconWrongSurfaceWarning(ref, resolution)
  if (warning !== null) warn(warning)
  return resolution.source
}

/**
 * A DIRECT variant lookup on a surface, routed through a runtime provider: the
 * file path, or null when the provider has no file (unknown group/row, a
 * wrong surface, a missing artifact, or a name-based source).
 */
export function resolveRuntimeVariant(
  group: string,
  surface: IconSurface,
  variant: string,
  provider: IconProvider,
): string | null {
  const source = provider.resolve(group, surface, variant)
  return source !== null && source.kind === "file" ? source.path : null
}
