import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  ICON_CONTEXTS,
  ICON_CONSUMER_VERSION,
  ICON_SURFACE_FOR_CONTEXT,
  IconConsumerError,
  SKIN_SURFACE_ROLES,
  assertIconConsumers,
  iconConsumerAllows,
  iconSurfaceForContext,
  isIconContext,
  lintIconConsumer,
  lintIconConsumers,
  readIconConsumerDeclaration,
  type IconConsumerDeclaration,
} from "../ports/icon-consumers.ts"
import { ICON_SURFACES, type IconGroup } from "../ports/icon-source.ts"
import { readIconManifest } from "../ports/icon-manifest.ts"

const WALLPAPER_ONLY: IconGroup = {
  surface: "wallpaper",
  variants: [{ name: "x", output: "x.svg" }],
}
const DARK_GLASS_ONLY: IconGroup = {
  surface: "dark-glass",
  variants: [{ name: "x", output: "x.svg" }],
}
const BOTH: IconGroup = {
  surface: "wallpaper",
  serves: ["wallpaper", "dark-glass"],
  variants: [{ name: "x", output: "x.svg" }],
}

/** A declaration that passes every rule: bar + panel, two groups, one opener. */
function declaration(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    version: ICON_CONSUMER_VERSION,
    id: "bar",
    surfaces: ["wallpaper", "dark-glass"],
    groups: ["battery", "volume"],
    categories: [
      { label: "Bar", context: "bar", groups: ["battery", "volume"] },
      {
        label: "Panels",
        context: "panel",
        opens_from: ["settings"],
        groups: ["volume"],
      },
    ],
    ...overrides,
  }
}

function groupLookup(
  entries: Readonly<Record<string, IconGroup>>,
): Readonly<Record<string, IconGroup>> {
  return entries
}

test("the skin/icon surface contract is one data map over every context", () => {
  assert.equal(iconSurfaceForContext("bar"), "wallpaper")
  for (const role of SKIN_SURFACE_ROLES) {
    assert.equal(isIconContext(role), true)
    if (role === "overlay") {
      assert.equal(iconSurfaceForContext(role), "solid")
    } else {
      assert.equal(iconSurfaceForContext(role), "dark-glass")
    }
  }
  // Every context resolves to a declared icon surface, and all three icon
  // surfaces are reachable: the map is total, not a partial table.
  for (const context of ICON_CONTEXTS) {
    assert.ok(ICON_SURFACES.includes(ICON_SURFACE_FOR_CONTEXT[context]))
  }
  assert.deepEqual(
    [...new Set(Object.values(ICON_SURFACE_FOR_CONTEXT))].sort(),
    [...ICON_SURFACES].sort(),
  )
  assert.equal(isIconContext("chrome"), false)
  assert.equal(isIconContext(undefined), false)
})

test("a valid declaration is typed and round-trips through JSON unchanged", () => {
  const parsed = readIconConsumerDeclaration(declaration(), "bar")
  assert.equal(parsed.version, ICON_CONSUMER_VERSION)
  assert.equal(parsed.id, "bar")
  assert.deepEqual(parsed.surfaces, ["wallpaper", "dark-glass"])
  assert.deepEqual(parsed.groups, ["battery", "volume"])
  assert.deepEqual(parsed.categories[0], {
    label: "Bar",
    context: "bar",
    groups: ["battery", "volume"],
  })
  assert.deepEqual(parsed.categories[1]?.opens_from, ["settings"])
  // JSON/YAML-serialisable: a round trip is the same declaration.
  assert.deepEqual(JSON.parse(JSON.stringify(parsed)), declaration())
})

test("the declaration id is the map key, not a second opinion", () => {
  assert.equal(readIconConsumerDeclaration(declaration(), "bar").id, "bar")
  assert.throws(
    () => readIconConsumerDeclaration(declaration(), "capture-tool"),
    /declares id "bar"; the map key and the declaration id must agree/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ id: "capture-tool" }), "bar"),
    /declares id "capture-tool"; the map key and the declaration id must agree/,
  )
})

test("a declaration must carry version 1", () => {
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ version: 2 })),
    IconConsumerError,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ version: 2 })),
    /version 2 is not supported: this contract implements version 1/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ version: undefined })),
    /version undefined is not supported/,
  )
})

test("consumer ids are kebab-case slugs", () => {
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ id: "" })),
    /"id" must be a non-empty string/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ id: "Bar" })),
    /consumer id "Bar" is not a kebab-case slug/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ id: "capture_tool" })),
    /not a kebab-case slug/,
  )
})

test("surfaces are a non-empty, unique subset of the icon surfaces", () => {
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ surfaces: [] })),
    /"surfaces" must be a non-empty array of surfaces/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ surfaces: ["card"] })),
    /"surfaces" names "card", not one of wallpaper, dark-glass, solid/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({ surfaces: ["wallpaper", "wallpaper"] }),
      ),
    /"surfaces" lists wallpaper twice/,
  )
})

test("the flat group list is non-empty and unique", () => {
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ groups: [] })),
    /"groups" must be a non-empty array/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({ groups: ["battery", "battery"] }),
      ),
    /"groups" lists "battery" twice/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ groups: ["battery", ""] })),
    /must be a non-empty string/,
  )
})

test("categories are a non-empty list of well-formed objects", () => {
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ categories: [] })),
    /"categories" must be a non-empty array/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ categories: ["Bar"] })),
    /a category must be an object/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [{ context: "bar", groups: ["battery", "volume"] }],
        }),
      ),
    /category "label" must be a non-empty string/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [
            { label: "Bar", context: "bar", groups: ["battery", "volume"] },
            { label: "Bar", context: "panel", groups: ["volume"] },
          ],
        }),
      ),
    /category label "Bar" is declared twice/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [{ label: "Bar", groups: ["battery", "volume"] }],
        }),
      ),
    /category "Bar" context is missing, expected one of bar, window/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          surfaces: ["wallpaper"],
          categories: [{ label: "Bar", context: "chrome", groups: ["battery"] }],
        }),
      ),
    /category "Bar" context is "chrome"/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [{ label: "Bar", context: "bar", groups: [] }],
        }),
      ),
    /category "Bar" "groups" must be a non-empty array/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [{ label: "Bar", context: "bar", groups: ["volume", "volume"] }],
        }),
      ),
    /category "Bar" "groups" lists "volume" twice/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [{ label: "Bar", context: "bar", groups: ["battery", "wifi"] }],
        }),
      ),
    /category "Bar" uses group "wifi", which is not in the consumer's flat "groups" list/,
  )
})

test("the flat group list and the categories own the same facts", () => {
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({ groups: ["battery", "volume", "tray"] }),
      ),
    /group "tray" is in the flat "groups" list but no category uses it/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({ surfaces: ["wallpaper", "dark-glass", "solid"] }),
      ),
    /"surfaces" declares solid but no category paints it/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          surfaces: ["wallpaper"],
          categories: [
            { label: "Bar", context: "bar", groups: ["battery", "volume"] },
            { label: "Panels", context: "panel", groups: ["volume"] },
          ],
        }),
      ),
    /category "Panels" is a "panel" category \(icon surface "dark-glass"\), which the consumer's "surfaces" \[wallpaper\] does not declare/,
  )
})

test("opens_from is a non-empty control-id list on a non-bar context", () => {
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [
            {
              label: "Bar",
              context: "bar",
              groups: ["battery", "volume"],
              opens_from: ["settings"],
            },
          ],
        }),
      ),
    /category "Bar" is a "bar" category and cannot declare "opens_from"/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [
            { label: "Bar", context: "bar", groups: ["battery", "volume"] },
            { label: "Panels", context: "panel", groups: ["volume"], opens_from: [] },
          ],
        }),
      ),
    /category "Panels" "opens_from" must be a non-empty array/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          categories: [
            { label: "Bar", context: "bar", groups: ["battery", "volume"] },
            {
              label: "Panels",
              context: "panel",
              groups: ["volume"],
              opens_from: ["settings", "settings"],
            },
          ],
        }),
      ),
    /category "Panels" "opens_from" lists "settings" twice/,
  )
})

test("the surface lint passes a declaration whose groups serve every category", () => {
  const parsed = readIconConsumerDeclaration(declaration(), "bar")
  const groups = groupLookup({ battery: BOTH, volume: BOTH })
  assert.deepEqual(lintIconConsumer(parsed, groups), [])
  assert.deepEqual(lintIconConsumers({ bar: parsed }, groups), [])
  assert.doesNotThrow(() => assertIconConsumers({ bar: parsed }, groups))
})

test("a wallpaper-only group in a dark-glass category fails the surface lint", () => {
  const parsed = readIconConsumerDeclaration(
    declaration({
      surfaces: ["dark-glass"],
      groups: ["battery"],
      categories: [{ label: "Panels", context: "panel", groups: ["battery"] }],
    }),
    "bar",
  )
  const issues = lintIconConsumer(parsed, groupLookup({ battery: WALLPAPER_ONLY }))
  assert.equal(issues.length, 1)
  assert.equal(issues[0]?.consumer, "bar")
  assert.equal(issues[0]?.category, "Panels")
  assert.equal(issues[0]?.group, "battery")
  assert.match(
    issues[0]?.message ?? "",
    /category "Panels" is a "panel" \(icon surface "dark-glass"\) but group "battery" serves \[wallpaper\]/,
  )
  assert.throws(
    () => assertIconConsumers({ bar: parsed }, groupLookup({ battery: WALLPAPER_ONLY })),
    IconConsumerError,
  )
})

test("a dark-glass-only group in a bar category fails the surface lint", () => {
  const parsed = readIconConsumerDeclaration(
    declaration({
      surfaces: ["wallpaper"],
      groups: ["settings-panel"],
      categories: [
        { label: "Bar", context: "bar", groups: ["settings-panel"] },
      ],
    }),
    "bar",
  )
  const issues = lintIconConsumer(
    parsed,
    groupLookup({ "settings-panel": DARK_GLASS_ONLY }),
  )
  assert.equal(issues.length, 1)
  assert.match(
    issues[0]?.message ?? "",
    /category "Bar" is a "bar" \(icon surface "wallpaper"\) but group "settings-panel" serves \[dark-glass\]/,
  )
})

test("a group the manifest does not declare fails the surface lint", () => {
  const parsed = readIconConsumerDeclaration(
    declaration({
      surfaces: ["wallpaper"],
      groups: ["ghost"],
      categories: [{ label: "Bar", context: "bar", groups: ["ghost"] }],
    }),
    "bar",
  )
  const issues = lintIconConsumer(parsed, groupLookup({}))
  assert.equal(issues.length, 1)
  assert.match(
    issues[0]?.message ?? "",
    /category "Bar" names group "ghost", which the manifest does not declare/,
  )
})

test("iconConsumerAllows answers the declared call sites only", () => {
  const parsed = readIconConsumerDeclaration(declaration(), "bar")
  assert.equal(iconConsumerAllows(parsed, "battery", "wallpaper"), true)
  assert.equal(iconConsumerAllows(parsed, "volume", "wallpaper"), true)
  assert.equal(iconConsumerAllows(parsed, "volume", "dark-glass"), true)
  // battery is declared in the bar category only.
  assert.equal(iconConsumerAllows(parsed, "battery", "dark-glass"), false)
  assert.equal(iconConsumerAllows(parsed, "volume", "solid"), false)
  assert.equal(iconConsumerAllows(parsed, "network", "wallpaper"), false)
})

test("the shipped consumers declare the evidenced bar and capture-tool refs", () => {
  const manifest = readIconManifest(
    JSON.parse(
      readFileSync(new URL("../icons.json", import.meta.url), "utf8"),
    ),
  )
  const bar: IconConsumerDeclaration | undefined = manifest.consumers.bar
  const capture: IconConsumerDeclaration | undefined =
    manifest.consumers["capture-tool"]
  assert.ok(bar !== undefined)
  assert.ok(capture !== undefined)

  assert.equal(iconConsumerAllows(bar, "battery", "wallpaper"), true)
  assert.equal(iconConsumerAllows(bar, "settings-panel", "dark-glass"), true)
  assert.equal(iconConsumerAllows(bar, "power-mode", "dark-glass"), true)
  // A bar group is never declared on a panel surface unless the panel uses it.
  assert.equal(iconConsumerAllows(bar, "settings-panel", "wallpaper"), false)
  assert.equal(iconConsumerAllows(bar, "btop", "dark-glass"), false)

  assert.equal(iconConsumerAllows(capture, "capture-tool", "dark-glass"), true)
  assert.equal(iconConsumerAllows(capture, "capture-tool", "wallpaper"), false)
})
