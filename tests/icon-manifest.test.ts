import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  ICON_MANIFEST_SCHEMA_VERSION,
  IconManifestError,
  readIconGroup,
  readIconManifest,
} from "../ports/icon-manifest.ts"
import { lintIconConsumers } from "../ports/icon-consumers.ts"
import type { IconGroup } from "../ports/icon-source.ts"

function fixture(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
  )
}

test("a schema_major 3 manifest is accepted and both reserved sections are split off", () => {
  const manifest = readIconManifest(fixture("icon-manifest-v3.json"))
  assert.equal(ICON_MANIFEST_SCHEMA_VERSION, 3)
  assert.equal(manifest.schemaVersion, 3)
  assert.deepEqual(Object.keys(manifest.groups).sort(), [
    "power-menu",
    "volume",
    "wlogout",
  ])
  assert.equal("schemaVersion" in manifest.groups, false)
  assert.equal("consumers" in manifest.groups, false)
  assert.deepEqual(Object.keys(manifest.consumers).sort(), ["bar", "session"])
  assert.equal(manifest.consumers.bar?.id, "bar")
  assert.deepEqual(manifest.consumers.bar?.surfaces, ["wallpaper", "dark-glass"])
})

test("a schema_major 2 manifest is rejected for having no consumer declarations", () => {
  assert.throws(
    () => readIconManifest(fixture("icon-manifest-v2.json")),
    (error: unknown) => {
      assert.ok(error instanceof IconManifestError)
      assert.match(error.message, /schemaVersion 2 is not supported/)
      assert.match(error.message, /implements schema_major 3/)
      assert.match(error.message, /v2 has no consumer declarations/)
      assert.match(
        error.message,
        /re-emit the manifest with the schema_major 3 consumer projection/,
      )
      return true
    },
  )
})

test("a schema_major 1 manifest is rejected with a clear error", () => {
  assert.throws(
    () => readIconManifest(fixture("icon-manifest-v1.json")),
    (error: unknown) => {
      assert.ok(error instanceof IconManifestError)
      assert.match(error.message, /schemaVersion 1 is not supported/)
      assert.match(error.message, /implements schema_major 3/)
      assert.match(error.message, /has no consumer declarations/)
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
      assert.match(error.message, /re-emit it with the consumer projection/)
      return true
    },
  )
})

test("a non-object and a future version are rejected", () => {
  assert.throws(() => readIconManifest(null), IconManifestError)
  assert.throws(() => readIconManifest([{ schemaVersion: 3 }]), IconManifestError)
  assert.throws(
    () => readIconManifest({ schemaVersion: "3" }),
    /no integer "schemaVersion"/,
  )
  assert.throws(
    () => readIconManifest({ schemaVersion: 4 }),
    /bump ags-platform, do not downgrade the manifest/,
  )
})

test("the consumers section is validated as part of the gate", () => {
  assert.throws(
    () => readIconManifest({ schemaVersion: 3, consumers: [] }),
    /"consumers" must be an object of consumer id -> declaration/,
  )
  assert.throws(
    () =>
      readIconManifest({
        schemaVersion: 3,
        consumers: {
          bar: {
            version: 1,
            id: "not-bar",
            surfaces: ["wallpaper"],
            groups: ["volume"],
            categories: [{ label: "Bar", context: "bar", groups: ["volume"] }],
          },
        },
      }),
    /map key and the declaration id must agree/,
  )
  assert.throws(
    () =>
      readIconManifest({
        schemaVersion: 3,
        consumers: { bar: { version: 2, id: "bar" } },
      }),
    /icons manifest "consumers": consumer "bar" version 2 is not supported/,
  )
  // An absent section is the empty map, so a bare corpus projection still gates.
  assert.deepEqual(readIconManifest({ schemaVersion: 3 }).consumers, {})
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

function styledGroup(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    surface: "wallpaper",
    serves: ["wallpaper", "dark-glass"],
    styles: ["rune", "badge"],
    surface_styles: { wallpaper: "rune", "dark-glass": "badge" },
    variants: [
      {
        name: "bluetooth-on",
        state: "bluetooth-on",
        style: "rune",
        output: "bluetooth-on.svg",
      },
      {
        name: "bluetooth-off",
        state: "bluetooth-off",
        style: "rune",
        output: "bluetooth-off.svg",
      },
      {
        name: "bluetooth-on-badge",
        state: "bluetooth-on",
        style: "badge",
        output: "bluetooth-on-badge.svg",
        surface: "dark-glass",
      },
      {
        name: "bluetooth-off-badge",
        state: "bluetooth-off",
        style: "badge",
        output: "bluetooth-off-badge.svg",
        surface: "dark-glass",
      },
    ],
    ...overrides,
  }
}

test("styles and surface_styles are accepted and typed", () => {
  const group = readIconGroup(styledGroup(), "bluetooth")
  assert.deepEqual(group.styles, ["rune", "badge"])
  assert.deepEqual(group.surface_styles, {
    wallpaper: "rune",
    "dark-glass": "badge",
  })
  const badge = group.variants.find((variant) => variant.name === "bluetooth-on-badge")
  assert.equal(badge?.state, "bluetooth-on")
  assert.equal(badge?.style, "badge")
  assert.equal(badge?.surface, "dark-glass")
})

test("surface_styles must name a surface the group serves", () => {
  assert.throws(
    () => readIconGroup(styledGroup({ surface_styles: { chrome: "rune" } }), "bluetooth"),
    /"surface_styles" names "chrome", not one of wallpaper, dark-glass, solid/,
  )
  assert.throws(
    () => readIconGroup(styledGroup({ surface_styles: { solid: "rune" } }), "bluetooth"),
    /"surface_styles" names surface "solid", which the group does not serve \[wallpaper, dark-glass\]/,
  )
  assert.throws(
    () => readIconGroup(styledGroup({ surface_styles: ["rune"] }), "bluetooth"),
    /"surface_styles" must be an object of surface -> style/,
  )
})

test("surface_styles must name a declared style", () => {
  assert.throws(
    () => readIconGroup(styledGroup({ surface_styles: { wallpaper: "flat" } }), "bluetooth"),
    /"surface_styles" maps "wallpaper" to "flat", not one of the declared styles \[rune, badge\]/,
  )
})

test("a group without styles must not carry surface_styles", () => {
  assert.throws(
    () =>
      readIconGroup(
        {
          surface: "wallpaper",
          surface_styles: { wallpaper: "default" },
          variants: [{ name: "x", output: "x.svg" }],
        },
        "battery",
      ),
    /group "battery": "surface_styles" is declared but the group has no "styles" axis/,
  )
})

test("a styled group's rows must declare a declared style", () => {
  assert.throws(
    () =>
      readIconGroup(
        styledGroup({
          variants: [{ name: "x", state: "x", style: "flat", output: "x.svg" }],
        }),
        "bluetooth",
      ),
    /variant "x" style "flat" is not one of the group's declared styles \[rune, badge\]/,
  )
  assert.throws(
    () =>
      readIconGroup(
        {
          surface: "wallpaper",
          styles: ["rune"],
          variants: [{ name: "x", output: "x.svg" }],
        },
        "rune-only",
      ),
    /variant "x" must declare a "style" from the group's \[rune\]/,
  )
})

test("the shipped icons.json is the schema_major 3 projection with consumer declarations", () => {
  const raw = JSON.parse(
    readFileSync(new URL("../icons.json", import.meta.url), "utf8"),
  ) as { schemaVersion?: unknown; consumers?: unknown }
  assert.equal(raw.schemaVersion, ICON_MANIFEST_SCHEMA_VERSION)

  const manifest = readIconManifest(raw)
  const names = Object.keys(manifest.groups)
  assert.deepEqual(
    names,
    Object.keys(raw).filter(
      (key) => key !== "schemaVersion" && key !== "consumers",
    ),
  )

  const multiSurface: string[] = []
  let rows = 0
  for (const name of names) {
    const group = readIconGroup(manifest.groups[name], name)
    rows += group.variants.length
    assert.ok(group.variants.length > 0, `${name} has variants`)
    for (const variant of group.variants) {
      assert.equal(
        variant.name.startsWith("system-"),
        false,
        `${name} still carries the retired row ${variant.name}`,
      )
    }
    if (group.serves !== undefined && group.serves.length > 1) {
      multiSurface.push(name)
    }
  }
  // The surface dimension replaced the system-* duplicates. v1.2.0 also makes
  // the bar's brightness glyph and media strip legal on the wallpaper, so the
  // multi-surface inventory is exactly these nine groups.
  assert.deepEqual(
    multiSurface.sort(),
    [
      "battery",
      "bluetooth",
      "brightness",
      "media-controls",
      "media-transport",
      "media-transport-panel",
      "microphone",
      "power-menu",
      "volume",
    ],
    `unexpected multi-surface groups: ${multiSurface.join(", ")}`,
  )
  // dotfiles-assets v1.1.0: 130 -> 132 rows (bluetooth's two badge rows);
  // v1.2.0 adds served surfaces only, so the row count and names hold.
  assert.equal(rows, 132, `the corpus has 132 rows, got ${rows}`)

  // v1.2.0: the four groups the bar paints over the wallpaper declare both
  // surfaces. Their refs used to blank with `wrong-surface` in the bundled
  // pre-converge fallback.
  for (const name of [
    "brightness",
    "media-controls",
    "media-transport",
    "media-transport-panel",
  ]) {
    const group = readIconGroup(manifest.groups[name], name)
    assert.deepEqual(
      group.serves,
      ["wallpaper", "dark-glass"],
      `${name} must serve wallpaper and dark-glass`,
    )
  }

  // The one bluetooth category keeps both drawings and the surface map that
  // chooses between them; the projection carries all three fields.
  const bluetooth = readIconGroup(manifest.groups["bluetooth"], "bluetooth")
  assert.deepEqual(bluetooth.styles, ["rune", "badge"])
  assert.deepEqual(bluetooth.surface_styles, {
    wallpaper: "rune",
    "dark-glass": "badge",
  })
  const badge = bluetooth.variants.find(
    (variant) => variant.name === "bluetooth-on-badge",
  )
  assert.equal(badge?.state, "bluetooth-on")
  assert.equal(badge?.style, "badge")
  // v1.2.0 dropped the row-level `dark-glass` override: the badge row is
  // served on every group surface and `surface_styles` selects the drawing.
  assert.equal(badge?.surface, undefined)
  assert.equal(
    names.some((name) => name.startsWith("system-")),
    false,
    "no system-* group",
  )

  // REQ-152: `consumers` is the second reserved key, typed by the gate and
  // linted against the shipped groups. The composition's known consumers are
  // `bar` (wallpaper + dark-glass) and `capture-tool` (dark-glass only).
  assert.deepEqual(Object.keys(manifest.consumers).sort(), [
    "bar",
    "capture-tool",
  ])
  assert.deepEqual(manifest.consumers.bar?.surfaces, ["wallpaper", "dark-glass"])
  assert.deepEqual(manifest.consumers["capture-tool"]?.surfaces, ["dark-glass"])

  const groupMap = new Map<string, IconGroup>()
  for (const name of names) {
    groupMap.set(name, readIconGroup(manifest.groups[name], name))
  }
  assert.deepEqual(lintIconConsumers(manifest.consumers, groupMap), [])
})
