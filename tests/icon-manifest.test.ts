import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  ICON_MANIFEST_SCHEMA_VERSION,
  IconManifestError,
  readIconGroup,
  readIconManifest,
} from "../ports/icon-manifest.ts"

function fixture(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
  )
}

test("a schema_major 2 manifest is accepted and the version is split off", () => {
  const manifest = readIconManifest(fixture("icon-manifest-v2.json"))
  assert.equal(ICON_MANIFEST_SCHEMA_VERSION, 2)
  assert.equal(manifest.schemaVersion, 2)
  assert.deepEqual(Object.keys(manifest.groups).sort(), [
    "power-menu",
    "volume",
    "wlogout",
  ])
  assert.equal("schemaVersion" in manifest.groups, false)
})

test("a schema_major 1 manifest is rejected with a clear error", () => {
  assert.throws(
    () => readIconManifest(fixture("icon-manifest-v1.json")),
    (error: unknown) => {
      assert.ok(error instanceof IconManifestError)
      assert.match(error.message, /schemaVersion 1 is not supported/)
      assert.match(error.message, /implements schema_major 2/)
      assert.match(error.message, /re-emit the manifest from dotfiles-assets v1\.0\.0/)
      return true
    },
  )
})

test("a version-less manifest is rejected as retired", () => {
  assert.throws(
    () => readIconManifest({ volume: { surface: "wallpaper", variants: [] } }),
    (error: unknown) => {
      assert.ok(error instanceof IconManifestError)
      assert.match(error.message, /no integer "schemaVersion"/)
      assert.match(error.message, /re-emit it from dotfiles-assets v1\.0\.0/)
      return true
    },
  )
})

test("a non-object and a future version are rejected", () => {
  assert.throws(() => readIconManifest(null), IconManifestError)
  assert.throws(() => readIconManifest([{ schemaVersion: 2 }]), IconManifestError)
  assert.throws(
    () => readIconManifest({ schemaVersion: "2" }),
    /no integer "schemaVersion"/,
  )
  assert.throws(
    () => readIconManifest({ schemaVersion: 3 }),
    /bump ags-platform, do not downgrade the manifest/,
  )
})

test("a group must declare a legal surface and serves", () => {
  assert.throws(
    () => readIconGroup({ variants: [] }, "no-surface"),
    /group "no-surface": "surface" is missing/,
  )
  assert.throws(
    () => readIconGroup({ surface: "cards", variants: [] }, "bad-surface"),
    /group "bad-surface": "surface" is "cards"/,
  )
  assert.throws(
    () =>
      readIconGroup(
        { surface: "wallpaper", serves: ["dark-glass"], variants: [] },
        "omits",
      ),
    /"serves" \[dark-glass\] omits the group's own surface "wallpaper"/,
  )
  assert.throws(
    () =>
      readIconGroup(
        { surface: "wallpaper", serves: ["wallpaper", "wallpaper"], variants: [] },
        "twice",
      ),
    /"serves" lists wallpaper twice/,
  )
  assert.throws(
    () =>
      readIconGroup(
        { surface: "wallpaper", serves: ["wallpaper", "chrome"], variants: [] },
        "unknown",
      ),
    /"serves" names "chrome"/,
  )
  assert.throws(
    () => readIconGroup({ surface: "wallpaper", serves: [], variants: [] }, "empty"),
    /"serves" must be a non-empty array/,
  )
})

test("a group must declare well-formed variants", () => {
  const surface = "wallpaper"
  assert.throws(
    () => readIconGroup({ surface, variants: [] }, "empty"),
    /"variants" must be a non-empty array/,
  )
  assert.throws(
    () => readIconGroup({ surface, variants: [{ output: "x.svg" }] }, "nameless"),
    /has no non-empty "name"/,
  )
  assert.throws(
    () => readIconGroup({ surface, variants: [{ name: "x" }] }, "outless"),
    /variant "x" has no non-empty "output"/,
  )
  assert.throws(
    () =>
      readIconGroup(
        { surface, variants: [{ name: "x", output: "../escape.svg" }] },
        "path",
      ),
    /is not a bare file name/,
  )
  assert.throws(
    () =>
      readIconGroup(
        {
          surface,
          variants: [
            { name: "x", output: "x.svg" },
            { name: "x", output: "x2.svg" },
          ],
        },
        "dupe",
      ),
    /variant "x" is declared twice/,
  )
  assert.throws(
    () =>
      readIconGroup(
        {
          surface,
          serves: ["wallpaper", "dark-glass"],
          variants: [{ name: "x", output: "x.svg", surface: "solid" }],
        },
        "pinned",
      ),
    /variant "x" pins surface "solid" outside the group's serves/,
  )
})

test("the shipped icons.json is the schema_major 2 projection of the corpus", () => {
  const raw = JSON.parse(
    readFileSync(new URL("../icons.json", import.meta.url), "utf8"),
  ) as { schemaVersion?: unknown }
  assert.equal(raw.schemaVersion, ICON_MANIFEST_SCHEMA_VERSION)

  const manifest = readIconManifest(raw)
  const names = Object.keys(manifest.groups)
  assert.deepEqual(names, Object.keys(raw).filter((key) => key !== "schemaVersion"))

  let multiSurface = 0
  for (const name of names) {
    const group = readIconGroup(manifest.groups[name], name)
    assert.ok(group.variants.length > 0, `${name} has variants`)
    for (const variant of group.variants) {
      assert.equal(
        variant.name.startsWith("system-"),
        false,
        `${name} still carries the retired row ${variant.name}`,
      )
    }
    if (group.serves !== undefined && group.serves.length > 1) multiSurface += 1
  }
  // The surface dimension replaced the system-* duplicates: at least the
  // battery/volume/microphone/power-menu families serve more than one surface.
  assert.ok(multiSurface >= 4, `expected >= 4 multi-surface groups, got ${multiSurface}`)
  assert.equal(
    names.some((name) => name.startsWith("system-")),
    false,
    "no system-* group",
  )
})
