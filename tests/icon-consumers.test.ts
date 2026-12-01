import { test } from "node:test"
import assert from "node:assert/strict"
import {
  ICON_CONTEXTS,
  ICON_CONSUMER_VERSION,
  ICON_SURFACE_FOR_CONTEXT,
  IconConsumerError,
  SKIN_SURFACE_ROLES,
  assertIconConsumers,
  iconConsumerAllows,
  iconConsumerCategorySurface,
  iconSurfaceForContext,
  isIconContext,
  lintIconConsumer,
  lintIconConsumers,
  readIconConsumerDeclaration,
  readIconConsumerList,
} from "../ports/icon-consumers.ts"
import { ICON_SURFACES, type IconGroup } from "../ports/icon-source.ts"

const WALLPAPER_ONLY: IconGroup = {
  surface: "wallpaper",
  variants: [{ name: "x", output: "x.svg" }],
}
const DARK_GLASS_ONLY: IconGroup = {
  surface: "dark-glass",
  variants: [{ name: "x", output: "x.svg" }],
}
const SOLID_ONLY: IconGroup = {
  surface: "solid",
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

test("the expected id is cross-checked against the declaration id", () => {
  assert.equal(readIconConsumerDeclaration(declaration(), "bar").id, "bar")
  assert.throws(
    () => readIconConsumerDeclaration(declaration(), "capture-tool"),
    /declares id "bar"; the expected id and the declaration id must agree/,
  )
  assert.throws(
    () => readIconConsumerDeclaration(declaration({ id: "capture-tool" }), "bar"),
    /declares id "capture-tool"; the expected id and the declaration id must agree/,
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

test("a category may override the context's default surface", () => {
  // The corpus's `ui` group is solid and is painted inside a window. The
  // context default (window -> dark-glass) cannot express that.
  const base = {
    version: 1,
    id: "clipboard",
    groups: ["ui"],
    categories: [
      { label: "Clipboard window", context: "window", groups: ["ui"] },
    ],
  }

  // Without an override the category resolves to dark-glass; the solid-only
  // group fails the lint (and a surfaces:["solid"] declaration is refused).
  const defaulted = readIconConsumerDeclaration(
    { ...base, surfaces: ["dark-glass"] },
    "clipboard",
  )
  assert.equal(defaulted.categories[0]?.surface, undefined)
  assert.equal(
    iconConsumerCategorySurface(defaulted.categories[0]!),
    "dark-glass",
  )
  const [issue] = lintIconConsumer(defaulted, groupLookup({ ui: SOLID_ONLY }))
  assert.match(
    issue?.message ?? "",
    /category "Clipboard window" is a "window" \(icon surface "dark-glass"\) but group "ui" serves \[solid\]/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        { ...base, surfaces: ["solid"] },
        "clipboard",
      ),
    /category "Clipboard window" is a "window" category \(icon surface "dark-glass"\), which the consumer's "surfaces" \[solid\] does not declare/,
  )

  // The explicit surface wins, and the same declaration lints clean.
  const overridden = readIconConsumerDeclaration(
    {
      ...base,
      surfaces: ["solid"],
      categories: [
        {
          label: "Clipboard window",
          context: "window",
          surface: "solid",
          groups: ["ui"],
        },
      ],
    },
    "clipboard",
  )
  assert.deepEqual(overridden.categories[0], {
    label: "Clipboard window",
    context: "window",
    surface: "solid",
    groups: ["ui"],
  })
  assert.equal(
    iconConsumerCategorySurface(overridden.categories[0]!),
    "solid",
  )
  assert.deepEqual(lintIconConsumer(overridden, groupLookup({ ui: SOLID_ONLY })), [])
  assert.equal(iconConsumerAllows(overridden, "ui", "solid"), true)
  assert.equal(iconConsumerAllows(overridden, "ui", "dark-glass"), false)
})

test("the overlay default still resolves to solid", () => {
  const session = readIconConsumerDeclaration(
    {
      version: 1,
      id: "session",
      surfaces: ["solid"],
      groups: ["power-menu"],
      categories: [
        { label: "Overlay", context: "overlay", groups: ["power-menu"] },
      ],
    },
    "session",
  )
  assert.equal(session.categories[0]?.surface, undefined)
  assert.equal(iconConsumerCategorySurface(session.categories[0]!), "solid")
  assert.deepEqual(
    lintIconConsumer(session, groupLookup({ "power-menu": SOLID_ONLY })),
    [],
  )
})

test("the surfaces union uses the resolved category surfaces", () => {
  const mixed = {
    version: 1,
    id: "bar",
    surfaces: ["wallpaper", "solid"],
    groups: ["battery", "ui"],
    categories: [
      { label: "Bar", context: "bar", groups: ["battery"] },
      {
        label: "Clipboard window",
        context: "window",
        surface: "solid",
        groups: ["ui"],
      },
    ],
  }
  const parsed = readIconConsumerDeclaration(mixed, "bar")
  assert.deepEqual(
    lintIconConsumer(
      parsed,
      groupLookup({ battery: BOTH, ui: SOLID_ONLY }),
    ),
    [],
  )

  // Removing the override makes the solid surface phantom; declaring only
  // dark-glass for the window category makes the resolved union mismatch.
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        {
          ...mixed,
          groups: ["battery"],
          categories: [{ label: "Bar", context: "bar", groups: ["battery"] }],
        },
        "bar",
      ),
    /"surfaces" declares solid but no category paints it/,
  )
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        { ...mixed, surfaces: ["wallpaper"] },
        "bar",
      ),
    /category "Clipboard window" is a "window" category \(icon surface "solid"\), which the consumer's "surfaces" \[wallpaper\] does not declare/,
  )
})

test("an explicit category surface must be an icon surface", () => {
  assert.throws(
    () =>
      readIconConsumerDeclaration(
        declaration({
          surfaces: ["wallpaper"],
          categories: [
            {
              label: "Bar",
              context: "bar",
              surface: "card",
              groups: ["battery", "volume"],
            },
          ],
        }),
        "bar",
      ),
    /category "Bar" surface is "card", not one of wallpaper, dark-glass, solid/,
  )
})

test("the bar declaration without a surface still uses wallpaper", () => {
  const bar = readIconConsumerDeclaration(declaration(), "bar")
  assert.equal(bar.categories[0]?.surface, undefined)
  assert.equal(iconConsumerCategorySurface(bar.categories[0]!), "wallpaper")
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

test("a list document aggregates N declarations with one validation", () => {
  const capture = {
    version: 1,
    id: "capture-tool",
    surfaces: ["dark-glass"],
    groups: ["capture-tool"],
    categories: [
      {
        label: "Capture controls",
        context: "panel",
        groups: ["capture-tool"],
      },
    ],
  }
  const list = readIconConsumerList({
    version: 1,
    consumers: [declaration(), capture],
  })
  assert.equal(list.version, ICON_CONSUMER_VERSION)
  assert.deepEqual(list.consumers.map((consumer) => consumer.id), [
    "bar",
    "capture-tool",
  ])
  // JSON/YAML-serialisable: the list round-trips unchanged.
  assert.deepEqual(JSON.parse(JSON.stringify(list)), {
    version: 1,
    consumers: [declaration(), capture],
  })

  // One call lints the aggregate; a bare list is accepted as the collection.
  const groups = groupLookup({
    battery: BOTH,
    volume: BOTH,
    "capture-tool": DARK_GLASS_ONLY,
  })
  assert.deepEqual(lintIconConsumers(list.consumers, groups), [])
  assert.doesNotThrow(() => assertIconConsumers(list.consumers, groups))
})

test("a list document refuses a bad version, an empty list and duplicate ids", () => {
  assert.throws(
    () => readIconConsumerList({ version: 2, consumers: [declaration()] }),
    /icons consumer list version 2 is not supported: this contract implements version 1/,
  )
  assert.throws(
    () => readIconConsumerList({ version: 1, consumers: [] }),
    /"consumers" must be a non-empty array of declarations/,
  )
  assert.throws(
    () =>
      readIconConsumerList({
        version: 1,
        consumers: [declaration(), declaration()],
      }),
    /icons consumer list declares consumer "bar" twice/,
  )
  assert.throws(
    () => readIconConsumerList([declaration()]),
    /icons consumer list must be an object with "version" and "consumers"/,
  )
  assert.throws(
    () =>
      readIconConsumerList({
        version: 1,
        consumers: [declaration({ version: 2 })],
      }),
    /version 2 is not supported: this contract implements version 1/,
  )
})

test("a list document keeps the per-category surface lint", () => {
  const broken = {
    version: 1,
    id: "broken",
    surfaces: ["dark-glass"],
    groups: ["btop"],
    categories: [{ label: "Panels", context: "panel", groups: ["btop"] }],
  }
  const list = readIconConsumerList({ version: 1, consumers: [broken] })
  const issues = lintIconConsumers(list.consumers, groupLookup({ btop: WALLPAPER_ONLY }))
  assert.equal(issues.length, 1)
  assert.match(
    issues[0]?.message ?? "",
    /category "Panels" is a "panel" \(icon surface "dark-glass"\) but group "btop" serves \[wallpaper\]/,
  )
})
