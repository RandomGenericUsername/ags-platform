import { test } from "node:test"
import assert from "node:assert/strict"

import {
  DESKTOP_DESCRIPTOR_SCHEMA_VERSION,
  DESKTOP_METRICS,
  DesktopDescriptorError,
  desktopBarItems,
  desktopMetrics,
  isDesktopVisible,
  parseDesktopDescriptor,
  validateDesktopDescriptor,
  type DesktopBarDescriptor,
} from "../kit/desktop/descriptor.ts"
import {
  AudioRow,
  AudioWidget,
  BarShell,
  Clock,
  IconSlot,
  PanelOpener,
  PanelRow,
  PanelShell,
  WorkspaceIndicator,
  readDesktopValue,
  renderDesktopBar,
  type DesktopNode,
} from "../kit/desktop/views.ts"
import { DESKTOP_BAR_FIXTURE, fixtureIcons } from "./fixtures/desktop-bar.ts"

// --- pure tree helpers ----------------------------------------------------

function children(node: DesktopNode): DesktopNode[] {
  switch (node.kind) {
    case "centerbox":
      return [...node.start, ...node.center, ...node.end]
    case "box":
    case "button":
      return [...node.children]
    default:
      return []
  }
}

function walk(node: DesktopNode): DesktopNode[] {
  return [node, ...children(node).flatMap(walk)]
}

function ofKind<K extends DesktopNode["kind"]>(
  root: DesktopNode,
  kind: K,
): Extract<DesktopNode, { kind: K }>[] {
  return walk(root).filter(
    (node): node is Extract<DesktopNode, { kind: K }> => node.kind === kind,
  )
}

function classOf(node: DesktopNode): string {
  const value = node.props.class
  return value === undefined ? "" : readDesktopValue(value)
}

function nodeById(root: DesktopNode, id: string): DesktopNode | undefined {
  return walk(root).find((node) => node.nodeId === id)
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

// --- descriptor contract -------------------------------------------------

test("desktop metrics are the 48/28/340/44/20 contract", () => {
  assert.deepEqual(DESKTOP_METRICS, {
    barHeight: 48,
    barIcon: 28,
    panelWidth: 340,
    panelRowHeight: 44,
    panelIcon: 20,
    panelChevron: 10,
  })
  assert.equal(desktopMetrics({ metrics: { barHeight: 52 } }).barHeight, 52)
  assert.equal(desktopMetrics({ metrics: { barHeight: 52 } }).barIcon, 28)
})

test("the fixture descriptor round-trips through JSON and the validator", () => {
  const copy = clone(DESKTOP_BAR_FIXTURE)
  assert.deepEqual(validateDesktopDescriptor(copy), [])
  const parsed = parseDesktopDescriptor(copy)
  assert.deepEqual(parsed, DESKTOP_BAR_FIXTURE)
  assert.equal(parsed.schemaVersion, DESKTOP_DESCRIPTOR_SCHEMA_VERSION)
  assert.deepEqual(
    desktopBarItems(parsed).map(({ section, item }) => `${section}:${item.id}`),
    [
      "start:workspaces",
      "center:clock",
      "end:battery",
      "end:network",
      "end:volume",
      "end:bluetooth",
      "end:microphone",
      "end:power-menu",
      "end:panel-opener",
    ],
  )
})

test("the descriptor validator rejects a wrong schema, duplicate ids and bad addresses", () => {
  const wrongSchema = clone(DESKTOP_BAR_FIXTURE) as unknown as Record<string, unknown>
  wrongSchema.schemaVersion = 2
  assert.throws(
    () => parseDesktopDescriptor(wrongSchema),
    (error: unknown) =>
      error instanceof DesktopDescriptorError &&
      error.issues.some((issue) => issue.includes("schemaVersion")),
  )

  const duplicate = clone(DESKTOP_BAR_FIXTURE)
  const duplicated = {
    ...duplicate,
    sections: {
      ...duplicate.sections,
      end: [...duplicate.sections.end, clone(duplicate.sections.end[0])],
    },
  }
  assert.throws(
    () => parseDesktopDescriptor(duplicated),
    (error: unknown) =>
      error instanceof DesktopDescriptorError &&
      error.issues.some((issue) => issue.includes("duplicates")),
  )

  const badSurface = clone(DESKTOP_BAR_FIXTURE) as unknown as {
    sections: { end: Array<Record<string, unknown>> }
  }
  badSurface.sections.end[0].surface = "chrome"
  assert.throws(
    () => parseDesktopDescriptor(badSurface),
    (error: unknown) =>
      error instanceof DesktopDescriptorError &&
      error.issues.some((issue) => issue.includes("surface")),
  )

  const badCondition = clone(DESKTOP_BAR_FIXTURE) as unknown as {
    sections: { end: Array<Record<string, unknown>> }
  }
  badCondition.sections.end[0].visibleWhen = { kind: "sometimes" }
  assert.throws(
    () => parseDesktopDescriptor(badCondition),
    (error: unknown) =>
      error instanceof DesktopDescriptorError &&
      error.issues.some((issue) => issue.includes("visibleWhen.kind")),
  )
})

test("declarative conditions resolve without callbacks", () => {
  assert.equal(isDesktopVisible(undefined, {}), true)
  assert.equal(
    isDesktopVisible({ kind: "equals", key: "recording", value: true }, { recording: true }),
    true,
  )
  assert.equal(
    isDesktopVisible({ kind: "equals", key: "recording", value: true }, { recording: false }),
    false,
  )
  assert.equal(
    isDesktopVisible(
      { kind: "not", condition: { kind: "equals", key: "wireless", value: true } },
      { wireless: true },
    ),
    false,
  )
  assert.equal(
    isDesktopVisible({ kind: "equals", key: "missing", value: true }, {}),
    false,
  )
})

// --- component contracts -------------------------------------------------

test("BarShell renders a centerbox with start/center/end in order", () => {
  const shell = BarShell({
    start: [WorkspaceIndicator({ id: "workspaces", count: 4, active: 1 })],
    center: [Clock({ id: "clock", date: "2026-11-30", time: "20:14" })],
    end: [IconSlot({ id: "battery", source: null })],
  })

  assert.equal(shell.kind, "centerbox")
  if (shell.kind !== "centerbox") return
  assert.equal(shell.start.length, 1)
  assert.equal(shell.center.length, 1)
  assert.equal(shell.end.length, 1)
  assert.equal(nodeById(shell, "workspaces")?.kind, "box")
  assert.equal(nodeById(shell, "clock")?.kind, "box")
  assert.equal(nodeById(shell, "battery")?.kind, "button")
  assert.equal(shell.props.heightRequest, undefined)
})

test("WorkspaceIndicator renders live buttons and an inert, input-free variant", () => {
  let clicked = 0
  const live = WorkspaceIndicator({
    id: "workspaces",
    count: 4,
    active: 2,
    onActivate: (workspace) => {
      clicked = workspace
    },
  })
  const liveButtons = ofKind(live, "button")
  assert.equal(liveButtons.length, 4)
  assert.equal(classOf(liveButtons[1]), "workspace-btn active")
  assert.equal(classOf(liveButtons[0]), "workspace-btn")
  liveButtons[1].props.onClicked?.()
  assert.equal(clicked, 2)

  const inert = WorkspaceIndicator({ id: "workspaces", count: 4, active: 2, inert: true })
  assert.match(classOf(inert), /is-inert/)
  for (const button of ofKind(inert, "button")) {
    assert.equal(button.props.onClicked, undefined)
    assert.equal(button.props.sensitive, false)
    assert.match(classOf(button), /is-inert/)
  }
})

test("Clock renders the two real labels", () => {
  const clock = Clock({ id: "clock", date: "2026-11-30", time: "20:14" })
  assert.equal(classOf(clock), "clock")
  assert.deepEqual(
    ofKind(clock, "label").map((label) => readDesktopValue(label.props.label)),
    ["2026-11-30", "20:14"],
  )
})

test("IconSlot draws a supplied source at 28px by default and supports inert", () => {
  const slot = IconSlot({
    id: "battery",
    source: { kind: "file", path: "/icons/battery.svg" },
    label: "75%",
    tooltip: "Battery",
    onActivate: () => undefined,
  })
  assert.equal(classOf(slot), "widget")
  assert.equal(readDesktopValue(slot.props.tooltipText as () => string), "Battery")
  const images = ofKind(slot, "image")
  assert.equal(images.length, 1)
  assert.equal(images[0].props.pixelSize, 28)
  assert.equal(classOf(images[0]), "widget-icon")
  assert.deepEqual(readDesktopValue(images[0].props.source), {
    kind: "file",
    path: "/icons/battery.svg",
  })
  assert.equal(typeof slot.props.onClicked, "function")

  const inert = IconSlot({ id: "battery", source: null, inert: true })
  assert.match(classOf(inert), /is-inert/)
  assert.equal(inert.props.onClicked, undefined)
  assert.equal(inert.props.sensitive, false)
})

test("AudioWidget is the volume icon plus the level slider, inert-able", () => {
  const live = AudioWidget({
    id: "volume",
    icon: { kind: "file", path: "/icons/volume.svg" },
    value: 62,
    onToggleMute: () => undefined,
    onChange: () => undefined,
  })
  const liveSlider = ofKind(live, "slider")[0]
  assert.equal(liveSlider.props.min, 0)
  assert.equal(liveSlider.props.max, 100)
  assert.equal(liveSlider.props.value, 62)
  assert.equal(typeof liveSlider.props.onChange, "function")
  const liveImage = ofKind(live, "image")[0]
  assert.equal(liveImage.props.pixelSize, 17)
  assert.equal(classOf(liveImage), "settings-slider-icon")

  const inert = AudioWidget({ id: "volume", icon: null, value: 62, inert: true })
  const inertSlider = ofKind(inert, "slider")[0]
  assert.equal(inertSlider.props.onChange, undefined)
  assert.equal(inertSlider.props.sensitive, false)
  assert.match(classOf(inert), /is-inert/)
})

test("PanelOpener is the settings affordance at the bar icon size", () => {
  const opener = PanelOpener({
    id: "panel-opener",
    source: { kind: "name", name: "settings-symbolic" },
    active: true,
  })
  assert.match(classOf(opener), /settings-widget/)
  assert.match(classOf(opener), /panel-opener/)
  assert.match(classOf(opener), /settings-open/)
  assert.equal(ofKind(opener, "image")[0].props.pixelSize, 28)
  assert.equal(readDesktopValue(opener.props.tooltipText as () => string), "Settings")
})

test("PanelShell renders its title and ordered rows", () => {
  const shell = PanelShell({
    id: "connectivity",
    title: "Connectivity",
    rows: [
      PanelRow({ id: "panel-bluetooth", icon: null, title: "Bluetooth" }),
      PanelRow({ id: "panel-network", icon: null, title: "Wi-Fi" }),
    ],
  })
  assert.equal(classOf(shell), "settings-surface")
  assert.equal(shell.props.widthRequest, undefined)
  const labels = ofKind(shell, "label")
  assert.equal(readDesktopValue(labels[0].props.label), "Connectivity")
  assert.equal(classOf(labels[0]), "panel-title")
  assert.ok(nodeById(shell, "panel-bluetooth"))
  assert.ok(nodeById(shell, "panel-network"))
})

test("PanelRow keeps the 44px/20px row chrome, subtitle and chevron", () => {
  const row = PanelRow({
    id: "panel-bluetooth",
    icon: { kind: "file", path: "/icons/bt.svg" },
    title: "Bluetooth",
    subtitle: "Garuda Buds - connected",
  })
  assert.equal(row.kind, "button")
  assert.equal(row.props.heightRequest, 44)
  assert.equal(classOf(row), "settings-net panel-row")
  assert.equal(ofKind(row, "image")[0].props.pixelSize, 20)
  const labels = ofKind(row, "label").map((label) => readDesktopValue(label.props.label))
  assert.deepEqual(labels, ["Bluetooth", "Garuda Buds - connected", "\u203A"])

  const inert = PanelRow({ id: "panel-bluetooth", icon: null, title: "Bluetooth", inert: true })
  assert.equal(inert.props.onClicked, undefined)
  assert.equal(inert.props.sensitive, false)
  assert.match(classOf(inert), /is-inert/)
})

test("AudioRow reuses the row chrome and the one slider implementation", () => {
  const row = AudioRow({
    id: "panel-sound",
    icon: null,
    title: "Sound",
    subtitle: "62%",
    value: 62,
  })
  assert.equal(row.props.heightRequest, 44)
  assert.equal(ofKind(row, "image")[0].props.pixelSize, 20)
  assert.equal(ofKind(row, "slider").length, 1)
  assert.equal(ofKind(row, "label").some((label) => readDesktopValue(label.props.label) === "\u203A"), false)
})

// --- the one render path -------------------------------------------------

function renderedFixture(inert: boolean) {
  return renderDesktopBar(DESKTOP_BAR_FIXTURE, {
    icons: fixtureIcons,
    inert,
    handlers: inert
      ? undefined
      : {
          activate: () => undefined,
          workspace: () => undefined,
          toggleMute: () => undefined,
          setVolume: () => undefined,
          openPanel: () => undefined,
        },
  })
}

test("the fixture descriptor renders through every platform component", () => {
  const { bar, panel, metrics } = renderedFixture(true)
  assert.equal(metrics.barHeight, 48)

  const all = [...walk(bar), ...walk(panel)]
  const sources = all
    .filter((node) => node.kind === "image")
    .map((node) => readDesktopValue((node as Extract<DesktopNode, { kind: "image" }>).props.source))
    .map((source) => (source === null ? "BLANK" : source.kind === "name" ? source.name : source.path))

  assert.deepEqual(sources, [
    "battery/discharging-75@wallpaper",
    "network/wifi-full@wallpaper",
    "volume/volume-medium@wallpaper",
    "bluetooth/bluetooth-on@wallpaper",
    "microphone/microphone-mic-on@wallpaper",
    "power-menu/default@wallpaper",
    "settings/default@wallpaper",
    "bluetooth/bluetooth-on@dark-glass",
    "network/wifi-full@dark-glass",
    "battery/discharging-75@dark-glass",
    "volume/volume-medium@dark-glass",
  ])

  // Order is the descriptor's, not a component's: start, center, then end.
  const barIds = walk(bar)
    .map((node) => node.nodeId)
    .filter((id): id is string => id !== undefined)
  assert.deepEqual(
    barIds.filter((id) => !id.includes(":") && !id.startsWith("bar-")),
    ["bar", "workspaces", "clock", "battery", "network", "volume", "bluetooth", "microphone", "power-menu", "panel-opener"],
  )

  // Every declared item and row reached a component (no re-implemented widget
  // and no silently dropped slot).
  const renderedIds = new Set(all.map((node) => node.nodeId))
  for (const { item } of desktopBarItems(DESKTOP_BAR_FIXTURE)) {
    assert.ok(renderedIds.has(item.id), `bar item ${item.id} rendered`)
  }
  for (const row of DESKTOP_BAR_FIXTURE.panel.rows) {
    assert.ok(renderedIds.has(row.id), `panel row ${row.id} rendered`)
  }

  // Workspaces + clock are the real shell, not placeholder text.
  assert.equal(ofKind(bar, "label").filter((label) => readDesktopValue(label.props.label) === "1").length, 1)
  assert.ok(ofKind(bar, "label").some((label) => readDesktopValue(label.props.label) === "20:14"))
})

test("inert mode strips every handler and dims every component; live mode keeps them", () => {
  const inert = renderedFixture(true)
  const inertNodes = [...walk(inert.bar), ...walk(inert.panel)]
  const inertButtons = inertNodes.filter(
    (node): node is Extract<DesktopNode, { kind: "button" }> => node.kind === "button",
  )
  const inertSliders = inertNodes.filter(
    (node): node is Extract<DesktopNode, { kind: "slider" }> => node.kind === "slider",
  )
  assert.ok(inertButtons.length > 0)
  assert.ok(inertSliders.length > 0)
  for (const button of inertButtons) {
    assert.equal(button.props.onClicked, undefined)
    assert.equal(button.props.sensitive, false)
    assert.match(classOf(button), /is-inert/)
  }
  for (const slider of inertSliders) {
    assert.equal(slider.props.onChange, undefined)
    assert.equal(slider.props.sensitive, false)
    assert.match(classOf(slider), /is-inert/)
  }

  const live = renderedFixture(false)
  const liveNodes = [...walk(live.bar), ...walk(live.panel)]
  const liveButtons = liveNodes.filter(
    (node): node is Extract<DesktopNode, { kind: "button" }> => node.kind === "button",
  )
  assert.ok(liveButtons.length > 0)
  for (const button of liveButtons) {
    assert.equal(typeof button.props.onClicked, "function")
    assert.equal(classOf(button).includes("is-inert"), false)
  }
  const liveSlider = liveNodes.find(
    (node): node is Extract<DesktopNode, { kind: "slider" }> => node.kind === "slider",
  )
  assert.equal(typeof liveSlider?.props.onChange, "function")
})

test("a false condition removes the item from the rendered bar", () => {
  const hidden: DesktopBarDescriptor = {
    ...clone(DESKTOP_BAR_FIXTURE),
    state: { ...DESKTOP_BAR_FIXTURE.state, recording: false },
  }
  const { bar } = renderDesktopBar(hidden, { icons: fixtureIcons, inert: true })
  assert.equal(nodeById(bar, "microphone"), undefined)
  assert.ok(nodeById(bar, "battery"))
})
