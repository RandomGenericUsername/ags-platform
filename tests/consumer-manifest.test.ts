import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  CONSUMER_ELEMENT_KINDS,
  CONSUMER_MANIFEST_VERSION,
  ConsumerManifestError,
  isConsumerElementKind,
  lintConsumerManifest,
  lintConsumerNames,
  readConsumerManifest,
  readConsumerRegistry,
} from "../ports/consumer-manifest.ts"
import type {
  ConsumerManifest,
  ConsumerRegistry,
} from "../ports/consumer-manifest.ts"
import type { IconGroup } from "../ports/icon-source.ts"

/** A corpus slice that can serve the bar-shaped fixture below. */
const GROUPS: Readonly<Record<string, IconGroup>> = {
  volume: {
    surface: "wallpaper",
    serves: ["wallpaper", "dark-glass"],
    variants: [
      { name: "volume-high", output: "volume-high.svg" },
      { name: "volume-low", output: "volume-low.svg" },
    ],
  },
  battery: {
    surface: "wallpaper",
    variants: [{ name: "battery-full", output: "battery-full.svg" }],
  },
  settings: {
    surface: "dark-glass",
    variants: [{ name: "default", output: "settings.svg" }],
  },
  "capture-tool": {
    surface: "solid",
    variants: [
      { name: "camera-accent", output: "camera-accent.svg" },
      { name: "warning-caution", output: "warning-caution.svg" },
    ],
  },
}

/** The bar-shaped manifest from doc 118 §4, plus one slot-referencing row. */
function manifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: CONSUMER_MANIFEST_VERSION,
    id: "bar",
    slots: [
      {
        id: "bar-audio",
        group: "volume",
        surface: "wallpaper",
        state: "volumeStateKey",
        size: 28,
      },
      {
        id: "bar-battery",
        group: "battery",
        surface: "wallpaper",
        state: "batteryStateKey",
        size: 36,
      },
    ],
    panels: [
      {
        id: "panel-audio",
        label: "Sound panel",
        trigger: { slot: "bar-audio", open: "audioOpen" },
        elements: [
          {
            kind: "section-header",
            id: "panel-audio-output-header",
            text: "Output",
          },
          {
            kind: "slider",
            id: "panel-audio-output-slider",
            group: "volume",
            surface: "dark-glass",
            state: "volumeStateKey",
            value: "volumePercent",
            size: 17,
          },
          {
            kind: "button",
            id: "panel-audio-gear",
            group: "settings",
            surface: "dark-glass",
            variant: "default",
            action: "openAudioSettings",
          },
        ],
      },
      {
        id: "panel-audio-settings",
        label: "Sound settings",
        trigger: { slot: "panel-audio-gear", open: "audioSettingsOpen" },
        parent: "panel-audio",
        visibleWhen: "audioSettingsOpen",
        elements: [
          {
            kind: "switch",
            id: "panel-audio-settings-media",
            text: "Media",
            value: "mediaSwitch",
          },
          {
            kind: "disclosure",
            id: "panel-audio-settings-advanced",
            text: "Advanced",
            condition: "audioSettingsOpen",
            elements: [
              {
                kind: "row",
                id: "panel-audio-settings-advanced-row",
                slot: "bar-audio",
                text: "Audio source",
              },
            ],
          },
        ],
      },
    ],
    scripts: [
      {
        id: "capture-notify-camera",
        group: "capture-tool",
        variant: "camera-accent",
      },
      {
        id: "capture-notify-warning",
        group: "capture-tool",
        variant: "warning-caution",
      },
    ],
    ...overrides,
  }
}

/** The build-time registry the fixture's code names resolve against. */
function registry(
  overrides: Partial<Record<keyof ConsumerRegistry, readonly string[]>> = {},
): ConsumerRegistry {
  return {
    states: [
      "volumeStateKey",
      "batteryStateKey",
      "audioOpen",
      "audioSettingsOpen",
    ],
    values: ["volumePercent", "mediaSwitch"],
    conditions: ["audioSettingsOpen"],
    actions: ["openAudioSettings"],
    ...overrides,
  }
}

function read(overrides: Record<string, unknown> = {}): ConsumerManifest {
  return readConsumerManifest(manifest(overrides))
}

test("the standard element catalog is the documented closed set", () => {
  assert.deepEqual(CONSUMER_ELEMENT_KINDS, [
    "row",
    "icon",
    "slider",
    "switch",
    "icon-toggle",
    "button",
    "disclosure",
    "section-header",
    "hero",
    "segmented",
    "empty",
    "footer-row",
    "component",
  ])
  for (const kind of CONSUMER_ELEMENT_KINDS) {
    assert.equal(isConsumerElementKind(kind), true)
  }
  assert.equal(isConsumerElementKind("panel"), false)
  assert.equal(isConsumerElementKind(undefined), false)
})

test("a bar-shaped manifest reads into the typed contract", () => {
  const parsed = read()
  assert.equal(parsed.version, 1)
  assert.equal(parsed.id, "bar")
  assert.equal(parsed.slots.length, 2)
  assert.equal(parsed.panels.length, 2)
  assert.equal(parsed.scripts?.length, 2)

  const audio = parsed.slots.find((slot) => slot.id === "bar-audio")
  assert.deepEqual(audio, {
    id: "bar-audio",
    group: "volume",
    surface: "wallpaper",
    state: "volumeStateKey",
    size: 28,
  })
  // A slot without `spot` is unchanged: it remains its own visual place.
  assert.equal(audio === undefined ? true : "spot" in audio, false)

  const panel = parsed.panels.find((item) => item.id === "panel-audio")
  assert.deepEqual(panel?.trigger, { slot: "bar-audio", open: "audioOpen" })
  assert.equal(panel?.elements.length, 3)

  const settings = parsed.panels.find((item) => item.id === "panel-audio-settings")
  assert.equal(settings?.parent, "panel-audio")
  assert.equal(settings?.visibleWhen, "audioSettingsOpen")

  // A slot reference survives as a reference, not as a duplicated binding.
  const disclosure = settings?.elements.find(
    (element) => element.kind === "disclosure",
  )
  assert.equal(disclosure?.kind, "disclosure")
  if (disclosure?.kind === "disclosure") {
    assert.deepEqual(disclosure.elements[0], {
      kind: "row",
      id: "panel-audio-settings-advanced-row",
      slot: "bar-audio",
      text: "Audio source",
    })
  }

  // The reader freezes what it returns.
  assert.equal(Object.isFrozen(parsed), true)
  assert.equal(Object.isFrozen(parsed.slots), true)
  assert.equal(Object.isFrozen(parsed.panels), true)
})

test("slots that share a spot are modes of one visual place", () => {
  // The bar's Network is one place with three runtime modes. `spot` is shared,
  // not unique; a slot without it is its own place (its id).
  const parsed = readConsumerManifest(
    manifest({
      slots: [
        {
          id: "bar-wifi",
          group: "wifi",
          surface: "wallpaper",
          state: "wifiStateKey",
          spot: "network",
        },
        {
          id: "bar-wifi-status",
          group: "wifi-status",
          surface: "wallpaper",
          state: "wifiStatusStateKey",
          spot: "network",
        },
        {
          id: "bar-ethernet",
          group: "ethernet",
          surface: "wallpaper",
          state: "ethernetStateKey",
          spot: "network",
        },
        {
          id: "bar-battery",
          group: "battery",
          surface: "wallpaper",
          state: "batteryStateKey",
        },
      ],
      panels: [],
      scripts: [],
    }),
  )

  assert.deepEqual(
    parsed.slots.map((slot) => slot.spot),
    ["network", "network", "network", undefined],
  )
  assert.equal(parsed.slots[0].spot, "network")
  assert.equal("spot" in parsed.slots[3], false)
  assert.equal(Object.isFrozen(parsed.slots), true)
})

test("spot rejects null, non-strings and blank values with a named error", () => {
  for (const spot of [null, 42, true, "", "   ", {}]) {
    const value = manifest()
    const slots = value.slots as Record<string, unknown>[]
    slots[0] = { ...slots[0], spot }
    assert.throws(
      () => readConsumerManifest(value),
      (error: unknown) =>
        error instanceof ConsumerManifestError &&
        /"spot"/.test(error.message) &&
        /non-empty string/.test(error.message),
      `spot ${JSON.stringify(spot)} must be refused`,
    )
  }
})

test("a valid manifest passes both lints", () => {
  const parsed = read()
  assert.deepEqual(lintConsumerManifest(parsed, GROUPS), [])
  assert.deepEqual(lintConsumerNames(parsed, registry()), [])
})

test("the reader refuses duplicate slot/panel/element ids", () => {
  const duplicateSlot = manifest()
  const slots = duplicateSlot.slots as Record<string, unknown>[]
  slots.push({ ...slots[0] })
  assert.throws(
    () => readConsumerManifest(duplicateSlot),
    (error: unknown) =>
      error instanceof ConsumerManifestError &&
      /declared more than once/.test(error.message),
  )

  const duplicateElement = manifest()
  const panels = duplicateElement.panels as Record<string, unknown>[]
  const elements = panels[0].elements as Record<string, unknown>[]
  elements.push({ ...elements[0] })
  assert.throws(
    () => readConsumerManifest(duplicateElement),
    /declared more than once/,
  )
})

test("the reader refuses a slot with both state and variant", () => {
  const value = manifest()
  const slots = value.slots as Record<string, unknown>[]
  slots[0] = { ...slots[0], variant: "volume-high" }
  assert.throws(
    () => readConsumerManifest(value),
    /exactly one of "state"/,
  )
})

test("the reader refuses a trigger to a missing slot or element", () => {
  const value = manifest()
  const panels = value.panels as Record<string, unknown>[]
  panels[0].trigger = { slot: "bar-missing", open: "audioOpen" }
  assert.throws(
    () => readConsumerManifest(value),
    /neither a declared slot nor a panel element/,
  )
})

test("the reader refuses an element kind outside the catalog", () => {
  const value = manifest()
  const panels = value.panels as Record<string, unknown>[]
  const elements = panels[0].elements as Record<string, unknown>[]
  elements.push({ kind: "panel", id: "panel-audio-rogue" })
  assert.throws(
    () => readConsumerManifest(value),
    /expected one of row, icon, slider/,
  )
})

test("the reader refuses unknown keys at every level", () => {
  const topLevel = manifest({ extra: true })
  assert.throws(
    () => readConsumerManifest(topLevel),
    /unknown key "extra"/,
  )

  const value = manifest()
  const slots = value.slots as Record<string, unknown>[]
  slots[0] = { ...slots[0], bogus: "nope" }
  assert.throws(
    () => readConsumerManifest(value),
    /unknown key "bogus"/,
  )
})

test("an icon binding is a slot reference XOR an inline address", () => {
  const value = manifest()
  const panels = value.panels as Record<string, unknown>[]
  const elements = panels[0].elements as Record<string, unknown>[]
  elements.push({
    kind: "icon",
    id: "panel-audio-rogue-icon",
    slot: "bar-audio",
    group: "volume",
    surface: "wallpaper",
    state: "volumeStateKey",
  })
  assert.throws(
    () => readConsumerManifest(value),
    /never both/,
  )
})

test("a panel parent must resolve and cannot cycle", () => {
  const missing = manifest()
  const panels = missing.panels as Record<string, unknown>[]
  panels[1].parent = "panel-missing"
  assert.throws(
    () => readConsumerManifest(missing),
    /is not a declared panel/,
  )

  const cyclic = manifest()
  const cyclicPanels = cyclic.panels as Record<string, unknown>[]
  cyclicPanels[0].parent = "panel-audio-settings"
  assert.throws(
    () => readConsumerManifest(cyclic),
    /cyclic/,
  )
})

test("the corpus lint refuses a missing group, wrong surface and style", () => {
  const parsed = read()

  const missingGroup = readConsumerManifest(
    manifest({
      slots: [
        { id: "bar-audio", group: "missing", surface: "wallpaper", state: "x" },
      ],
      panels: [],
      scripts: [],
    }),
  )
  const missingIssues = lintConsumerManifest(missingGroup, GROUPS)
  assert.equal(missingIssues.length, 1)
  assert.match(missingIssues[0].message, /does not declare/)

  const wrongSurface = readConsumerManifest(
    manifest({
      slots: [
        { id: "bar-audio", group: "battery", surface: "dark-glass", state: "x" },
      ],
      panels: [],
      scripts: [],
    }),
  )
  const surfaceIssues = lintConsumerManifest(wrongSurface, GROUPS)
  assert.equal(surfaceIssues.length, 1)
  assert.match(surfaceIssues[0].message, /but the group serves \[wallpaper\]/)

  const wrongStyle = readConsumerManifest(
    manifest({
      slots: [
        {
          id: "bar-audio",
          group: "volume",
          surface: "wallpaper",
          state: "x",
          style: "badge",
        },
      ],
      panels: [],
      scripts: [],
    }),
  )
  const styleIssues = lintConsumerManifest(wrongStyle, GROUPS)
  assert.equal(styleIssues.length, 1)
  assert.match(styleIssues[0].message, /does not declare/)

  // The reference fixture itself is clean.
  assert.deepEqual(lintConsumerManifest(parsed, GROUPS), [])
})

test("the corpus lint refuses a literal variant the group does not draw", () => {
  const value = readConsumerManifest(
    manifest({
      slots: [
        {
          id: "bar-audio",
          group: "volume",
          surface: "wallpaper",
          variant: "volume-missing",
        },
      ],
      panels: [],
      scripts: [],
    }),
  )
  const issues = lintConsumerManifest(value, GROUPS)
  assert.equal(issues.length, 1)
  assert.match(issues[0].message, /names variant "volume-missing"/)
})

test("the corpus lint refuses a script variant the group does not draw", () => {
  const value = readConsumerManifest(
    manifest({
      slots: [],
      panels: [],
      scripts: [
        { id: "capture-notify-camera", group: "capture-tool", variant: "nope" },
      ],
    }),
  )
  const issues = lintConsumerManifest(value, GROUPS)
  assert.equal(issues.length, 1)
  assert.match(issues[0].message, /names variant "nope"/)
})

test("the name lint refuses a registry name the app does not register", () => {
  const parsed = read()
  const issues = lintConsumerNames(parsed, registry({ values: ["mediaSwitch"] }))
  assert.equal(issues.length, 1)
  assert.match(issues[0].message, /volumePercent/)
  assert.match(issues[0].message, /consumer registry does not declare/)
})

test("the name lint checks panel conditions and open flags", () => {
  const parsed = read()
  const issues = lintConsumerNames(
    parsed,
    registry({
      states: ["volumeStateKey", "batteryStateKey"],
      values: ["volumePercent"],
      conditions: [],
    }),
  )
  const messages = issues.map((issue) => issue.message).join("\n")
  assert.match(messages, /audioOpen/)
  assert.match(messages, /audioSettingsOpen/)
  assert.match(messages, /mediaSwitch/)
})

test("the registry reader validates the four buckets", () => {
  const parsed = readConsumerRegistry(registry())
  assert.deepEqual(parsed.states, [
    "volumeStateKey",
    "batteryStateKey",
    "audioOpen",
    "audioSettingsOpen",
  ])
  assert.deepEqual(parsed.actions, ["openAudioSettings"])
  assert.equal(Object.isFrozen(parsed), true)

  assert.throws(
    () => readConsumerRegistry({ ...registry(), extras: [] }),
    /unknown key "extras"/,
  )
  assert.throws(
    () => readConsumerRegistry({ states: [], values: [], conditions: [] }),
    /"actions" must be an array/,
  )
  assert.throws(
    () => readConsumerRegistry({ ...registry(), states: ["x", "x"] }),
    /lists "x" twice/,
  )
})

test("the module is pure: no gi:// or ags/ imports", () => {
  const source = readFileSync(
    new URL("../ports/consumer-manifest.ts", import.meta.url),
    "utf8",
  )
  assert.doesNotMatch(source, /from\s+["']gi:/)
  assert.doesNotMatch(source, /from\s+["']ags\//)
  assert.match(source, /from ["']\.\/icon-source\.ts["']/)
})
