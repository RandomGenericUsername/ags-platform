import GLib from "gi://GLib?version=2.0"
import { registryProvider } from "./icon"
import {
  createRuntimeIconProvider,
  resolveRuntimeIcon,
  resolveRuntimeVariant,
  type RuntimeManifestRead,
} from "../ports/icon-runtime"
import type {
  IconProvider,
  IconRef,
  IconSource,
  IconSurface,
} from "../ports/icon-source"

/**
 * The live icon source (REQ-153).
 *
 * Every app reads the manifest the runtime EMITS at
 * `$XDG_STATE_HOME/dotfiles/current/icons/icons.json`, beside the rendered
 * SVGs. The platform's bundled `icons.json` is a vendored projection that goes
 * stale as soon as the corpus adds a group (BUG-003: 207 blank resolutions), so
 * `registryProvider` is only the pre-converge fallback — never the source.
 *
 * The pure half lives in `../ports/icon-runtime`; this file binds it to GLib:
 * the read + existence checks, the default XDG paths, the `console.warn` sink
 * and the module-scoped cache.
 *
 * READ ONCE PER PROCESS. AGS is restart-mode for icons: a runtime icon
 * re-render restarts AGS, which re-evaluates this module. The default provider
 * is therefore built once and cached; a missing/invalid manifest warns once and
 * falls back, it never throws and never blanks the desktop.
 *
 * `runtimeIconProvider(options)` with explicit options builds a fresh provider
 * (tests and tooling); only the no-argument call is cached.
 */

const stateDir =
  GLib.getenv("XDG_STATE_HOME") ||
  `${GLib.get_home_dir()}/.local/state`

/** The `current` icon directory the runtime emits. */
export const RUNTIME_ICONS_DIR = `${stateDir}/dotfiles/current/icons`

/** The live consumer manifest, beside the rendered SVGs. */
export const RUNTIME_ICON_MANIFEST = `${RUNTIME_ICONS_DIR}/icons.json`

/** Overrides for a non-default runtime artifact (tests, tools). */
export interface RuntimeIconProviderOptions {
  /** Defaults to `RUNTIME_ICON_MANIFEST`. */
  readonly manifestPath?: string
  /** Defaults to the manifest's own directory. */
  readonly dir?: string
  /** Defaults to the bundled `registryProvider`. */
  readonly fallback?: IconProvider
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Read the live manifest through GLib; a failure is a value, not a throw. */
function readManifest(path: string): RuntimeManifestRead {
  try {
    if (!GLib.file_test(path, GLib.FileTest.EXISTS)) {
      return { ok: false, reason: "not found" }
    }
    const [ok, bytes] = GLib.file_get_contents(path)
    if (!ok) {
      return { ok: false, reason: "unreadable (file_get_contents failed)" }
    }
    return { ok: true, text: new TextDecoder("utf-8").decode(bytes) }
  } catch (error) {
    return { ok: false, reason: `unreadable (${describe(error)})` }
  }
}

function buildRuntimeIconProvider(
  options: RuntimeIconProviderOptions = {},
): IconProvider {
  return createRuntimeIconProvider({
    manifestPath: options.manifestPath ?? RUNTIME_ICON_MANIFEST,
    ...(options.dir === undefined ? {} : { dir: options.dir }),
    fallback: options.fallback ?? registryProvider,
    readManifest,
    exists: (path) => GLib.file_test(path, GLib.FileTest.EXISTS),
    warn: (message) => console.warn(message),
  })
}

/** The process-wide default provider (built lazily, read once). */
let cached: IconProvider | null = null

/**
 * The live provider every app should resolve through. A missing/invalid live
 * manifest warns once (at build) and returns the bundled fallback; a caller
 * that passes options gets a fresh, uncached provider.
 */
export function runtimeIconProvider(
  options?: RuntimeIconProviderOptions,
): IconProvider {
  if (options !== undefined) return buildRuntimeIconProvider(options)
  cached ??= buildRuntimeIconProvider()
  return cached
}

/**
 * Resolve an `IconRef` on the live provider (the platform chain). A
 * wrong-surface blank warns with the same text as `resolveIcon`; ordinary
 * blanks stay silent. `provider` is injectable for tests/tools.
 */
export function runtimeResolveIcon<S>(
  ref: IconRef<S>,
  state: S,
  provider: IconProvider = runtimeIconProvider(),
): IconSource | null {
  return resolveRuntimeIcon(ref, state, provider, (message) =>
    console.warn(message),
  )
}

/**
 * A direct variant lookup on the live provider: the rendered file path, or
 * null. `provider` is injectable for tests/tools.
 */
export function runtimeResolveVariant(
  group: string,
  surface: IconSurface,
  variant: string,
  provider: IconProvider = runtimeIconProvider(),
): string | null {
  return resolveRuntimeVariant(group, surface, variant, provider)
}
