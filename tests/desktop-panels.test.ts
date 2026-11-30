import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, resolve } from "node:path"

import {
  desktopPanelElements,
  desktopPanels,
  desktopPanelsForTrigger,
  validateDesktopDescriptor,
  type DesktopBarDescriptor,
  type DesktopPanelDefinition,
  type DesktopSlot,
} from "../kit/desktop/descriptor.ts"
import {
  readDesktopValue,
  type DesktopNode,
} from "../kit/desktop/views.ts"
import {
  renderDesktopPanel,
  renderDesktopPanels,
} from "../kit/desktop/panels/index.ts"
import {
  CapabilityTile,
  DetailRow,
  EmptyState,
  FooterRow,
  PanelHeader,
  SegmentedControl,
  SwitchRow,
} from "../kit/desktop/panels/index.ts"
import { DESKTOP_BAR_FIXTURE, fixtureIcons } from "./fixtures/desktop-bar.ts"

const here = dirname(fileURLToPath(import.meta.url))
const panelsDir = resolve(here, "../kit/desktop/panels")

// --- tree helpers ---------------------------------------------------------

function children(node: DesktopNode): DesktopNode[] {
  switch (node.kind) {
    case "centerbox":
      return [...node.start, ...node.center, ...node.end]
    case "box":
    case "button":
      return [...node.children]
    case "scroll":
      return [node.child]
    default:
      return []
  }
}

function walk(node: DesktopNode): DesktopNode[] {
  return [node, ...children(node).flatMap(walk)]
}

function classOf(node: DesktopNode): string {
  const value = node.props.class
  return value === undefined ? "" : readDesktopValue(value)
}

function nodeIds(root: DesktopNode): string[] {
  return walk(root)
    .map((node) => node.nodeId)
    .filter((id): id is string => id !== undefined)
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function panelDescriptor(
  mutate: (descriptor: DesktopBarDescriptor) => void,
): DesktopBarDescriptor {
  const copy = clone(DESKTOP_BAR_FIXTURE)
  mutate(copy)
  return copy
}

function rendered(inert: boolean) {
  return renderDesktopPanels(DESKTOP_BAR_FIXTURE, {
    icons: fixtureIcons,
    inert,
    handlers: inert
      ? undefined
      : {
          activate: () => undefined,
          toggle: () => undefined,
          setValue: () => undefined,
          select: () => undefined,
          back: () => undefined,
        },
  })
}

/** Every declared icon slot in one panel, in render order (one per image). */
function declaredSlots(panel: DesktopPanelDefinition): DesktopSlot[] {
  const slots: DesktopSlot[] = []
  if (panel.header?.slot !== undefined) slots.push(panel.header.slot)

  const controls = panel.header === undefined
    ? []
    : [
        ...(panel.header.control === undefined ? [] : [panel.header.control]),
        ...(panel.header.controls ?? []),
      ]
  for (const control of controls) {
    switch (control.kind) {
      case "slider":
        slots.push(control)
        break
      case "icon-toggle":
        slots.push({
          group: control.group,
          surface: control.surface,
          stateKey: control.value ? control.stateKey : control.offStateKey,
        })
        break
      case "switch":
      case "button":
        if (control.slot !== undefined) slots.push(control.slot)
        break
      default:
        break
    }
  }

  for (const element of desktopPanelElements(panel)) {
    switch (element.kind) {
      case "row":
      case "audio":
      case "slider":
        slots.push(element)
        continue
      case "footer-row":
        slots.push(element)
        continue
      case "icon-toggle":
        // One image swaps between two declared variants; the renderer draws the
        // variant the current value selects.
        slots.push({
          group: element.group,
          surface: element.surface,
          stateKey: element.value ? element.stateKey : element.offStateKey,
        })
        continue
      case "switch":
      case "button":
        if (element.slot !== undefined) slots.push(element.slot)
        continue
      case "empty":
        if (element.slot !== undefined) slots.push(element.slot)
        continue
      default:
        continue
    }
  }
  return slots
}

function renderedSlotNames(root: DesktopNode): string[] {
  return walk(root)
    .filter((node): node is Extract<DesktopNode, { kind: "image" }> => node.kind === "image")
    .map((node) => readDesktopValue(node.props.source))
    .map((source) => {
      assert.notEqual(source, null, "no panel image may render a null source")
      return source === null
        ? "BLANK"
        : source.kind === "name"
          ? source.name
          : source.path
    })
}

// --- descriptor contract ---------------------------------------------------

test("every bar-owned panel is in the fixture descriptor and round-trips JSON", () => {
  const copy = clone(DESKTOP_BAR_FIXTURE)
  assert.deepEqual(validateDesktopDescriptor(copy), [])
  const panels = desktopPanels(copy)
  assert.deepEqual(panels.map((panel) => panel.id), [
    "panel-settings",
    "panel-settings-wifi",
    "panel-settings-bluetooth",
    "panel-wifi-popup",
    "panel-bluetooth-popup",
    "panel-battery-popup",
    "panel-audio",
    "panel-tray",
    "panel-audio-settings",
    "panel-wifi-speedtest",
  ])
  // Sub-pages and in-panel popovers name their owner.
  for (const panel of panels) {
    if (panel.parent !== undefined) {
      assert.ok(
        panels.some((candidate) => candidate.id === panel.parent),
        `${panel.id} parent ${panel.parent} exists`,
      )
    }
  }
  // Every panel names the control that opens it.
  for (const panel of panels) {
    assert.equal(typeof panel.trigger?.nodeId, "string", `${panel.id} has a trigger`)
  }
})

test("panels are found by id and by the bar control that opens them", () => {
  assert.equal(desktopPanelsForTrigger(DESKTOP_BAR_FIXTURE, "network")[0].id, "panel-wifi-popup")
  assert.deepEqual(
    desktopPanelsForTrigger(DESKTOP_BAR_FIXTURE, "audio-mic").map((panel) => panel.id),
    [],
  )
  assert.equal(desktopPanelsForTrigger(DESKTOP_BAR_FIXTURE, "panel-opener")[0].id, "panel-settings")
})

test("the validator rejects an unknown family, a duplicate node and a bad icon toggle", () => {
  const unknownFamily = panelDescriptor((descriptor) => {
    ;(descriptor.panels as unknown as Array<{ family: string }>)[0].family = "chrome"
  })
  assert.ok(
    validateDesktopDescriptor(unknownFamily).some((issue) => issue.includes("family")),
  )

  const duplicate = panelDescriptor((descriptor) => {
    const panel = (descriptor.panels as DesktopPanelDefinition[])[0]
    ;(panel.sections as unknown as Array<Record<string, unknown>>)[0].id = "panel-settings"
  })
  assert.ok(
    validateDesktopDescriptor(duplicate).some((issue) => issue.includes("duplicates")),
  )

  const badToggle = panelDescriptor((descriptor) => {
    const wifi = (descriptor.panels as DesktopPanelDefinition[]).find(
      (panel) => panel.id === "panel-settings",
    )
    const section = wifi?.sections[0]
    const toggle = section?.elements[0] as unknown as Record<string, unknown>
    delete toggle.offStateKey
  })
  assert.ok(
    validateDesktopDescriptor(badToggle).some((issue) => issue.includes("offStateKey")),
  )

  const badSlider = panelDescriptor((descriptor) => {
    const audio = (descriptor.panels as DesktopPanelDefinition[]).find(
      (panel) => panel.id === "panel-audio",
    )
    const slider = audio?.sections[0].elements.find(
      (element) => element.kind === "slider",
    ) as unknown as Record<string, unknown>
    slider.value = 140
  })
  assert.ok(
    validateDesktopDescriptor(badSlider).some((issue) => issue.includes("value")),
  )
})

// --- the one render path ---------------------------------------------------

test("every panel renders through the kit, once per nodeId", () => {
  for (const panel of rendered(true)) {
    const ids = nodeIds(panel.node)
    assert.equal(new Set(ids).size, ids.length, `${panel.id} has no duplicate node ids`)
    assert.equal(ids[0], panel.id, `${panel.id} frame is its root node`)
    assert.ok(
      walk(panel.node).some((node) => node.nodeId === `${panel.id}:body`),
      `${panel.id} renders its section body`,
    )
  }
})

test("every declared section and element reaches a kit node", () => {
  const renderedPanels = new Map(
    rendered(true).map((panel) => [panel.id, new Set(nodeIds(panel.node))]),
  )
  for (const panel of desktopPanels(DESKTOP_BAR_FIXTURE)) {
    const ids = renderedPanels.get(panel.id)
    assert.notEqual(ids, undefined, `${panel.id} rendered`)
    for (const section of panel.sections) {
      assert.ok(ids?.has(section.id), `${panel.id}.${section.id} section rendered`)
    }
    for (const element of desktopPanelElements(panel)) {
      assert.ok(ids?.has(element.id), `${panel.id}.${element.id} element rendered`)
    }
  }
})

test("every trigger node id is a declared bar item or a rendered control", () => {
  const barIds = new Set(
    DESKTOP_BAR_FIXTURE.sections.start
      .concat(DESKTOP_BAR_FIXTURE.sections.center)
      .concat(DESKTOP_BAR_FIXTURE.sections.end)
      .map((item) => item.id),
  )
  const renderedIds = new Set(rendered(true).flatMap((panel) => nodeIds(panel.node)))
  // App-content bar rows (media strip, SNI tray, recording slot) are rendered by
  // the app, not the kit, so the kit descriptor omits them as ITEMS — but they
  // still open panels, so a trigger may name one. That partition is the bar's
  // `APP_CONTENT_IDS`; it is listed here so the check stays explicit.
  const appContentTriggers = new Set(["media-strip", "tray", "recording"])
  for (const panel of desktopPanels(DESKTOP_BAR_FIXTURE)) {
    const trigger = panel.trigger?.nodeId
    assert.equal(typeof trigger, "string")
    assert.ok(
      barIds.has(trigger ?? "") ||
        renderedIds.has(trigger ?? "") ||
        appContentTriggers.has(trigger ?? ""),
      `${panel.id} trigger ${String(trigger)} resolves`,
    )
  }
})

test("every icon slot is declared (group, surface, stateKey) and resolved from it", () => {
  for (const panel of desktopPanels(DESKTOP_BAR_FIXTURE)) {
    const { node } = renderDesktopPanel(panel, { icons: fixtureIcons, inert: true })
    const expected = declaredSlots(panel).map(
      (slot) => `${slot.group}/${slot.stateKey}@${slot.surface}`,
    )
    assert.deepEqual(
      renderedSlotNames(node),
      expected,
      `${panel.id} renders exactly its declared slots`,
    )
    for (const slot of declaredSlots(panel)) {
      assert.equal(typeof slot.group, "string")
      assert.ok(["wallpaper", "dark-glass", "solid"].includes(slot.surface))
      assert.equal(typeof slot.stateKey, "string")
    }
  }
})

test("inert panels strip every handler and dim; live panels keep them", () => {
  const inert = rendered(true).flatMap((panel) => walk(panel.node))
  const inertButtons = inert.filter(
    (node): node is Extract<DesktopNode, { kind: "button" }> => node.kind === "button",
  )
  const inertSwitches = inert.filter(
    (node): node is Extract<DesktopNode, { kind: "switch" }> => node.kind === "switch",
  )
  const inertSliders = inert.filter(
    (node): node is Extract<DesktopNode, { kind: "slider" }> => node.kind === "slider",
  )
  assert.ok(inertButtons.length > 0)
  assert.ok(inertSwitches.length > 0)
  assert.ok(inertSliders.length > 0)
  for (const button of inertButtons) {
    assert.equal(button.props.onClicked, undefined)
    assert.equal(button.props.sensitive, false)
    assert.match(classOf(button), /is-inert/)
  }
  for (const switchNode of inertSwitches) {
    assert.equal(switchNode.props.onToggled, undefined)
    assert.equal(switchNode.props.sensitive, false)
    assert.match(classOf(switchNode), /is-inert/)
  }
  for (const slider of inertSliders) {
    assert.equal(slider.props.onChange, undefined)
    assert.equal(slider.props.sensitive, false)
    assert.match(classOf(slider), /is-inert/)
  }

  const live = rendered(false).flatMap((panel) => walk(panel.node))
  const liveButtons = live.filter(
    (node): node is Extract<DesktopNode, { kind: "button" }> => node.kind === "button",
  )
  assert.ok(liveButtons.length > 0)
  for (const button of liveButtons) {
    assert.equal(typeof button.props.onClicked, "function")
    assert.equal(classOf(button).includes("is-inert"), false)
  }
  const liveSwitch = live.find(
    (node): node is Extract<DesktopNode, { kind: "switch" }> => node.kind === "switch",
  )
  assert.equal(typeof liveSwitch?.props.onToggled, "function")
  const liveSlider = live.find(
    (node): node is Extract<DesktopNode, { kind: "slider" }> => node.kind === "slider",
  )
  assert.equal(typeof liveSlider?.props.onChange, "function")
})

test("panel visibility is declarative data, not a callback", () => {
  const hidden = clone(DESKTOP_BAR_FIXTURE)
  ;(hidden as unknown as { state: Record<string, unknown> }).state = {
    ...hidden.state,
    audioSettingsOpen: false,
  }
  const panel = renderDesktopPanel(
    desktopPanels(hidden).find((entry) => entry.id === "panel-audio-settings")!,
    { icons: fixtureIcons, inert: true, state: hidden.state },
  )
  assert.equal(readDesktopValue(panel.node.props.visible as () => boolean), false)
  // Still mounted (the workbench inspects hidden panels), only invisible.
  assert.ok(nodeIds(panel.node).includes("panel-audio-settings:header") === false)
  assert.ok(nodeIds(panel.node).includes("panel-audio-settings-media"))
})

test("the kit is the only implementation: pure, app-free, one panel path", () => {
  const files = readdirSync(panelsDir).filter((file) => file.endsWith(".ts"))
  assert.ok(files.length >= 4)
  const appPolicy =
    /from "ags|gi:\/\/|Gtk\.|execAsync|pipewire|wifi-service|bluetooth-service|brightnessctl|nm-connection|blueman|wlogout|launchScopedApp|resolveVariant/
  for (const file of files) {
    const source = readFileSync(resolve(panelsDir, file), "utf8")
      // Comments explain the rule; only executable text is gated.
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
    assert.equal(appPolicy.test(source), false, `${file} carries no app policy/GTK`)
    assert.equal(
      /new Gtk|JSX\.Element|<box|<button|<label/.test(source),
      false,
      `${file} returns nodes, not markup`,
    )
  }
})

// --- component contracts ---------------------------------------------------

test("PanelHeader renders the real Wi-Fi head markup", () => {
  const header = PanelHeader({
    id: "wifi-head",
    family: "wifi",
    title: "Wi-Fi",
    subtitle: "garuda-5G · Excellent",
    icon: { kind: "file", path: "/icons/wifi.svg" },
    controls: [],
  })
  assert.equal(classOf(header), "wifi-head")
  assert.equal(classOf(walk(header).find((node) => node.nodeId === "wifi-head:title")!), "wifi-head-title")
  assert.equal(classOf(walk(header).find((node) => node.nodeId === "wifi-head:subtitle")!), "wifi-head-sub")
  const image = walk(header).find(
    (node): node is Extract<DesktopNode, { kind: "image" }> => node.kind === "image",
  )
  assert.equal(classOf(image!), "wifi-head-glyph-image")
  assert.equal(image?.props.pixelSize, 19)
})

test("PanelHeader renders the settings nav header with back and reading", () => {
  const header = PanelHeader({
    id: "battery-head",
    family: "battery",
    title: "Battery",
    reading: "75%",
    back: true,
  })
  assert.equal(classOf(header), "settings-nav-header")
  const labels = walk(header)
    .filter((node): node is Extract<DesktopNode, { kind: "label" }> => node.kind === "label")
    .map((node) => readDesktopValue(node.props.label))
  assert.deepEqual(labels, ["\u2039", "Battery", "75%"])
  assert.ok(walk(header).some((node) => node.nodeId === "battery-head:back"))
})

test("CapabilityTile keeps the tile chrome and the two hit regions", () => {
  const tile = CapabilityTile({
    id: "tile",
    title: "Wi-Fi",
    subtitle: "Off",
    elements: [],
    onActivate: () => undefined,
  })
  assert.equal(classOf(tile), "settings-tile")
  assert.ok(walk(tile).some((node) => node.nodeId === "tile:open"))
  const labels = walk(tile)
    .filter((node): node is Extract<DesktopNode, { kind: "label" }> => node.kind === "label")
    .map((node) => readDesktopValue(node.props.label))
  assert.deepEqual(labels, ["Wi-Fi", "Off", "\u203A"])
})

test("DetailRow, FooterRow and SegmentedControl use the bar's rows and chips", () => {
  const detail = DetailRow({ id: "detail", label: "MAC", value: "AA:BB" })
  assert.equal(classOf(detail), "settings-detail-row")
  assert.deepEqual(
    walk(detail)
      .filter((node): node is Extract<DesktopNode, { kind: "label" }> => node.kind === "label")
      .map((node) => readDesktopValue(node.props.label)),
    ["MAC", "AA:BB"],
  )

  const footer = FooterRow({
    id: "footer",
    title: "Network settings",
    note: "opens nm-connection-editor",
    icon: { kind: "file", path: "/icons/settings.svg" },
  })
  assert.equal(classOf(footer), "settings-wifi-settings-row")
  assert.ok(walk(footer).some((node) => node.nodeId === "footer:note"))

  const chips = SegmentedControl({
    id: "chips",
    options: [
      { id: "5m", label: "5m" },
      { id: "15m", label: "15m", active: true },
    ],
  })
  const chipButtons = walk(chips).filter(
    (node): node is Extract<DesktopNode, { kind: "button" }> => node.kind === "button",
  )
  assert.deepEqual(chipButtons.map(classOf), ["settings-chip", "settings-chip active"])

  const variants = SegmentedControl({
    id: "variants",
    variant: "variant",
    options: [
      { id: "low", label: "Low" },
      { id: "high", label: "High", active: true },
    ],
  })
  const variantButtons = walk(variants).filter(
    (node): node is Extract<DesktopNode, { kind: "button" }> => node.kind === "button",
  )
  assert.deepEqual(
    variantButtons.map(classOf),
    ["battery-variant-opt", "battery-variant-opt sel"],
  )
})

test("SwitchRow renders label, sub and switch; inert drops the handler", () => {
  const live = SwitchRow({
    id: "switch",
    label: "Notify on each test",
    subtitle: "A card per run",
    value: true,
    onToggled: () => undefined,
  })
  const liveSwitch = walk(live).find(
    (node): node is Extract<DesktopNode, { kind: "switch" }> => node.kind === "switch",
  )
  assert.equal(classOf(liveSwitch!), "settings-switch")
  assert.equal(typeof liveSwitch?.props.onToggled, "function")
  assert.equal(walk(live).some((node) => node.nodeId === "switch:subtitle"), true)

  const inert = SwitchRow({ id: "switch", label: "Notify", value: true, inert: true })
  const inertSwitch = walk(inert).find(
    (node): node is Extract<DesktopNode, { kind: "switch" }> => node.kind === "switch",
  )
  assert.equal(inertSwitch?.props.onToggled, undefined)
  assert.equal(inertSwitch?.props.sensitive, false)
})

test("EmptyState renders the Wi-Fi empty vocabulary at the requested slot", () => {
  const empty = EmptyState({
    id: "empty",
    variant: "wifi",
    title: "No networks found",
    body: "Move closer to the router.",
    actionLabel: "Scan again",
    icon: { kind: "file", path: "/icons/wifi-off.svg" },
  })
  assert.equal(classOf(empty), "wifi-empty-state")
  assert.equal(
    classOf(walk(empty).find((node) => node.nodeId === "empty:title")!),
    "wifi-empty-title",
  )
  const image = walk(empty).find(
    (node): node is Extract<DesktopNode, { kind: "image" }> => node.kind === "image",
  )
  assert.deepEqual(readDesktopValue(image!.props.source), {
    kind: "file",
    path: "/icons/wifi-off.svg",
  })
  assert.ok(walk(empty).some((node) => node.nodeId === "empty:action"))
})
