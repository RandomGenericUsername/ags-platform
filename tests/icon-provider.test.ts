import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  createManifestIconProvider,
  manifestArtifactName,
} from "../ports/icon-provider.ts"
import { IconManifestError } from "../ports/icon-manifest.ts"
import { explainIconSource, iconByStateKey, iconByVariant } from "../ports/icon-source.ts"

function fixture(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
  )
}

const manifest = fixture("icon-manifest-v2.json")
const shipped = JSON.parse(
  readFileSync(new URL("../icons.json", import.meta.url), "utf8"),
)

const DIR = "/state/dotfiles/current/icons"
const provider = createManifestIconProvider(manifest, {
  dir: DIR,
  exists: () => true,
})

test("a multi-surface group resolves <stem>@<surface>.svg and refuses another surface", () => {
  assert.deepEqual(provider.resolve("volume", "wallpaper", "medium"), {
    kind: "file",
    path: `${DIR}/volume-medium@wallpaper.svg`,
  })
  assert.deepEqual(provider.resolve("volume", "dark-glass", "medium"), {
    kind: "file",
    path: `${DIR}/volume-medium@dark-glass.svg`,
  })
  // volume serves wallpaper + dark-glass, never solid.
  assert.equal(provider.resolve("volume", "solid", "medium"), null)
})

test("a single-surface group keeps the bare <stem>.svg artifact", () => {
  assert.deepEqual(provider.resolve("wlogout", "wallpaper", "hibernate"), {
    kind: "file",
    path: `${DIR}/hibernate.svg`,
  })
  assert.equal(provider.resolve("wlogout", "dark-glass", "hibernate"), null)
})

test("surface_styles selects the drawing per surface through the platform chain", () => {
  const real = createManifestIconProvider(shipped, {
    dir: DIR,
    exists: () => true,
  })
  // The row the state table names is the rune row; the chain selects the
  // surface's style row before asking for the artifact.
  assert.deepEqual(real.resolve("bluetooth", "wallpaper", "bluetooth-on"), {
    kind: "file",
    path: `${DIR}/bluetooth-on@wallpaper.svg`,
  })
  assert.deepEqual(real.resolve("bluetooth", "dark-glass", "bluetooth-on-badge"), {
    kind: "file",
    path: `${DIR}/bluetooth-on-badge@dark-glass.svg`,
  })

  const ref = iconByStateKey<{ key: string }>("bluetooth", "dark-glass", (s) => s.key)
  const resolution = explainIconSource(real, ref, { key: "bluetooth-on" })
  assert.equal(resolution.ok, true)
  assert.deepEqual(resolution.ok ? resolution.source : null, {
    kind: "file",
    path: `${DIR}/bluetooth-on-badge@dark-glass.svg`,
  })
})

test("a missing artifact is a blank, not a broken path", () => {
  const none = createManifestIconProvider(manifest, {
    dir: DIR,
    exists: () => false,
  })
  assert.equal(none.resolve("volume", "wallpaper", "medium"), null)
})

test("a trailing slash on the directory never doubles the separator", () => {
  const slash = createManifestIconProvider(manifest, {
    dir: `${DIR}/`,
    exists: () => true,
  })
  assert.deepEqual(slash.resolve("wlogout", "wallpaper", "hibernate"), {
    kind: "file",
    path: `${DIR}/hibernate.svg`,
  })
})

test("barMappings and group answer the manifest's declarations", () => {
  assert.deepEqual(provider.barMappings("volume"), {
    states: { "volume-medium": "medium", "volume-muted": "muted" },
  })
  assert.equal(provider.barMappings("wlogout"), null)
  const group = provider.group("volume")
  assert.equal(group?.surface, "wallpaper")
  assert.deepEqual(group?.serves, ["wallpaper", "dark-glass"])
  assert.equal(provider.group("missing"), null)
})

test("manifestArtifactName is the naming half without touching the filesystem", () => {
  assert.equal(
    manifestArtifactName(manifest, "volume", "wallpaper", "medium"),
    "volume-medium@wallpaper.svg",
  )
  assert.equal(
    manifestArtifactName(manifest, "volume", "dark-glass", "medium"),
    "volume-medium@dark-glass.svg",
  )
  assert.equal(
    manifestArtifactName(manifest, "wlogout", "wallpaper", "hibernate"),
    "hibernate.svg",
  )
  assert.equal(
    manifestArtifactName(shipped, "bluetooth", "dark-glass", "bluetooth-on"),
    "bluetooth-on@dark-glass.svg",
  )
  assert.equal(
    manifestArtifactName(shipped, "bluetooth", "dark-glass", "bluetooth-on-badge"),
    "bluetooth-on-badge@dark-glass.svg",
  )
  assert.equal(manifestArtifactName(manifest, "missing", "wallpaper", "x"), null)
  assert.equal(manifestArtifactName(manifest, "volume", "wallpaper", "x"), null)
  assert.equal(manifestArtifactName(manifest, "wlogout", "dark-glass", "hibernate"), null)
})

test("the provider runs the platform chain end to end", () => {
  const ref = iconByStateKey<{ key: string }>("volume", "wallpaper", (s) => s.key)
  const bar = explainIconSource(provider, ref, { key: "volume-medium" })
  assert.equal(bar.ok, true)
  assert.deepEqual(bar.ok ? bar.source : null, {
    kind: "file",
    path: `${DIR}/volume-medium@wallpaper.svg`,
  })

  const wrong = explainIconSource(
    provider,
    iconByVariant("wlogout", "dark-glass", () => "hibernate"),
    undefined,
  )
  assert.equal(wrong.ok, false)
  assert.equal(wrong.ok ? null : wrong.reason, "wrong-surface")
})

test("the v2 gate and eager group validation still fail fast", () => {
  assert.throws(
    () => createManifestIconProvider({ schemaVersion: 1 }, { dir: DIR, exists: () => true }),
    IconManifestError,
  )
  assert.throws(
    () =>
      createManifestIconProvider(
        {
          schemaVersion: 2,
          broken: { variants: [{ name: "x", output: "x.svg" }] },
        },
        { dir: DIR, exists: () => true },
      ),
    /group "broken": "surface" is missing/,
  )
})
