import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  createRuntimeIconProvider,
  iconWrongSurfaceWarning,
  resolveRuntimeIcon,
  resolveRuntimeVariant,
  type RuntimeManifestRead,
} from "../ports/icon-runtime.ts"
import {
  explainIconSource,
  iconByStateKey,
  iconByVariant,
  type IconProvider,
} from "../ports/icon-source.ts"

function fixture(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
  )
}

const manifest = fixture("icon-manifest-v2.json")
const MANIFEST_PATH = "/state/dotfiles/current/icons/icons.json"
const DIR = "/state/dotfiles/current/icons"

/** A fallback that answers a recognizable name, so a fallback use is visible. */
const FALLBACK: IconProvider = {
  barMappings: () => null,
  group: () => null,
  resolve: () => ({ kind: "name", name: "bundled-fallback" }),
}

function ok(text: string): RuntimeManifestRead {
  return { ok: true, text }
}

function build(overrides: Record<string, unknown> = {}): {
  provider: IconProvider
  warnings: string[]
} {
  const warnings: string[] = []
  const provider = createRuntimeIconProvider({
    manifestPath: MANIFEST_PATH,
    fallback: FALLBACK,
    readManifest: () => ok(JSON.stringify(manifest)),
    exists: () => true,
    warn: (message) => warnings.push(message),
    ...overrides,
  })
  return { provider, warnings }
}

test("a readable live manifest builds the surface-aware provider", () => {
  const { provider, warnings } = build()
  assert.notEqual(provider, FALLBACK)
  assert.deepEqual(warnings, [])
  assert.deepEqual(provider.resolve("volume", "wallpaper", "medium"), {
    kind: "file",
    path: `${DIR}/volume-medium@wallpaper.svg`,
  })
  assert.deepEqual(provider.resolve("volume", "dark-glass", "medium"), {
    kind: "file",
    path: `${DIR}/volume-medium@dark-glass.svg`,
  })
  assert.equal(provider.resolve("volume", "solid", "medium"), null)
})

test("the artifact directory defaults to the manifest's own directory", () => {
  const { provider } = build()
  assert.deepEqual(provider.resolve("wlogout", "wallpaper", "hibernate"), {
    kind: "file",
    path: `${DIR}/hibernate.svg`,
  })
})

test("an explicit dir overrides the manifest's directory", () => {
  const { provider } = build({ dir: "/custom/icons" })
  assert.deepEqual(provider.resolve("volume", "wallpaper", "medium"), {
    kind: "file",
    path: "/custom/icons/volume-medium@wallpaper.svg",
  })
})

test("a missing manifest falls back once with the path and reason", () => {
  const warnings: string[] = []
  const provider = createRuntimeIconProvider({
    manifestPath: MANIFEST_PATH,
    fallback: FALLBACK,
    readManifest: () => ({ ok: false, reason: "not found" }),
    exists: () => true,
    warn: (message) => warnings.push(message),
  })
  assert.equal(provider, FALLBACK)
  assert.equal(warnings.length, 1)
  assert.match(
    warnings[0] ?? "",
    /runtime manifest "\/state\/dotfiles\/current\/icons\/icons\.json" is unavailable \(not found\); using the bundled fallback/,
  )

  // Constructed once: resolutions through the fallback do not warn again.
  const ref = iconByStateKey<{ key: string }>("volume", "wallpaper", (s) => s.key)
  resolveRuntimeIcon(ref, { key: "volume-medium" }, provider, (message) =>
    warnings.push(message),
  )
  resolveRuntimeVariant("volume", "wallpaper", "medium", provider)
  assert.equal(warnings.length, 1)
})

test("an unreadable manifest falls back once with the I/O reason", () => {
  const { provider, warnings } = build({
    readManifest: () => ({ ok: false, reason: "unreadable (permission denied)" }),
  })
  assert.equal(provider, FALLBACK)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0] ?? "", /is unavailable \(unreadable \(permission denied\)\)/)
})

test("invalid JSON falls back once with the parse reason", () => {
  const { provider, warnings } = build({ readManifest: () => ok("{") })
  assert.equal(provider, FALLBACK)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0] ?? "", /is not valid JSON/)
})

test("an invalid manifest falls back once with the gate reason", () => {
  const retired = build({
    readManifest: () => ok(JSON.stringify({ schemaVersion: 1 })),
  })
  assert.equal(retired.provider, FALLBACK)
  assert.equal(retired.warnings.length, 1)
  assert.match(retired.warnings[0] ?? "", /is not a usable icon manifest/)
  assert.match(retired.warnings[0] ?? "", /schemaVersion 1 is not supported/)

  const noSurface = build({
    readManifest: () =>
      ok(
        JSON.stringify({
          schemaVersion: 2,
          broken: { variants: [{ name: "x", output: "x.svg" }] },
        }),
      ),
  })
  assert.equal(noSurface.provider, FALLBACK)
  assert.match(noSurface.warnings[0] ?? "", /group "broken": "surface" is missing/)
})

test("runtimeResolveIcon runs the platform chain and warns on a wrong surface", () => {
  const { provider, warnings } = build()
  const good = resolveRuntimeIcon(
    iconByStateKey<{ key: string }>("volume", "wallpaper", (s) => s.key),
    { key: "volume-medium" },
    provider,
    (message) => warnings.push(message),
  )
  assert.deepEqual(good, {
    kind: "file",
    path: `${DIR}/volume-medium@wallpaper.svg`,
  })
  assert.equal(warnings.length, 0)

  const ref = iconByVariant("wlogout", "dark-glass", () => "hibernate")
  const blank = resolveRuntimeIcon(ref, undefined, provider, (message) =>
    warnings.push(message),
  )
  assert.equal(blank, null)
  assert.equal(warnings.length, 1)
  assert.match(
    warnings[0] ?? "",
    /ags-platform icons: group "wlogout" does not serve the "dark-glass" surface \(state key "hibernate"\); nothing drawn - fix the IconRef surface, not the manifest/,
  )
  // The shared helper is the one source of that text.
  const resolution = explainIconSource(provider, ref, undefined)
  assert.equal(iconWrongSurfaceWarning(ref, resolution), warnings[0])
})

test("runtimeResolveVariant answers a file or null", () => {
  const { provider } = build()
  assert.equal(
    resolveRuntimeVariant("volume", "dark-glass", "medium", provider),
    `${DIR}/volume-medium@dark-glass.svg`,
  )
  assert.equal(resolveRuntimeVariant("volume", "solid", "medium", provider), null)
  assert.equal(resolveRuntimeVariant("missing", "wallpaper", "x", provider), null)
})

test("the pure icon provider modules import no gi:// or ags", () => {
  for (const file of ["icon-provider.ts", "icon-runtime.ts"]) {
    const source = readFileSync(new URL(`../ports/${file}`, import.meta.url), "utf8")
    assert.doesNotMatch(
      source,
      /\bfrom\s+["']gi:\/\//,
      `${file} must not import gi://`,
    )
    assert.doesNotMatch(
      source,
      /\bfrom\s+["']ags\b/,
      `${file} must not import ags`,
    )
  }
})
