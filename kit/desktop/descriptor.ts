/**
 * The desktop bar descriptor (REQ-022).
 *
 * ONE typed, serialisable description of the bar + panel chrome. The bar emits
 * it from its live read models; the icon workbench consumes a fixture one and
 * renders the same presentational components. This module is PURE: it imports
 * only the pure icon-surface contract, so the descriptor, its conditions and
 * its validator run on a stock runner with no AGS/GTK.
 *
 * There is deliberately NO domain policy here. A slot names its manifest
 * `(group, surface, stateKey)`; the app decides how that key is produced. A
 * panel row names its label text; the app decides what the row does. Conditions
 * are declarative so a fixture descriptor can be round-tripped through JSON.
 *
 * Order lives in the descriptor (`sections.start/center/end`, `panel.rows`).
 * Reordering the bar is a descriptor edit, not a component edit.
 */

import { isIconSurface, type IconSurface } from "../../ports/icon-source.ts"

/** The descriptor schema version. Additive fields do not bump it. */
export const DESKTOP_DESCRIPTOR_SCHEMA_VERSION = 1 as const

/**
 * The chrome metrics the workbench pins at 1:1 and the bar uses as defaults.
 * This is the single source for 48/28/340/44/20 (plus the 10px row chevron).
 * Apps may override any value on a descriptor; the components read the
 * resolved metrics, never their own copy of these numbers.
 */
export interface DesktopMetrics {
  readonly barHeight: number
  readonly barIcon: number
  readonly panelWidth: number
  readonly panelRowHeight: number
  readonly panelIcon: number
  readonly panelChevron: number
}

export const DESKTOP_METRICS: DesktopMetrics = {
  barHeight: 48,
  barIcon: 28,
  panelWidth: 340,
  panelRowHeight: 44,
  panelIcon: 20,
  panelChevron: 10,
}

/** A value a declarative condition can compare. No functions, so it round-trips. */
export type DesktopStateValue = string | number | boolean

/** The state snapshot a descriptor is resolved against. */
export type DesktopState = Readonly<Record<string, DesktopStateValue>>

/**
 * A declarative visibility condition. `always` is the default; `equals` reads
 * one key from the descriptor's `state`; `not` composes. Conditions are data,
 * never callbacks, so the same descriptor is valid in the bar and in a fixture.
 */
export type DesktopCondition =
  | { readonly kind: "always" }
  | {
      readonly kind: "equals"
      readonly key: string
      readonly value: DesktopStateValue
    }
  | { readonly kind: "not"; readonly condition: DesktopCondition }

export const ALWAYS: DesktopCondition = { kind: "always" }

/** The common fields of every placed bar item / panel row. */
export interface DesktopItemBase {
  /** Stable identity. Unique across the whole descriptor. */
  readonly id: string
  /** Visible unless this condition resolves false. */
  readonly visibleWhen?: DesktopCondition
}

/**
 * One icon call site: the manifest group, the surface it sits on, and the
 * state key the app emits. The icon resolver turns this address into art.
 */
export interface DesktopSlot {
  readonly group: string
  readonly surface: IconSurface
  readonly stateKey: string
}

/** A plain icon widget: battery, network, bluetooth, microphone, power, … */
export interface DesktopIconItem extends DesktopItemBase, DesktopSlot {
  readonly kind: "icon"
  /** Optional text beside the icon. */
  readonly label?: string
  readonly tooltip?: string
  /** Overrides `metrics.barIcon`; the workbench uses 28. */
  readonly iconSize?: number
  /** A state flag (e.g. the panel this icon opens is open). */
  readonly active?: boolean
}

/** The workspace indicator. Its items are 1..count. */
export interface DesktopWorkspacesItem extends DesktopItemBase {
  readonly kind: "workspaces"
  readonly count: number
  readonly active: number
  readonly tooltip?: string
}

/** The clock. The app formats date/time; the component only places two labels. */
export interface DesktopClockItem extends DesktopItemBase {
  readonly kind: "clock"
  readonly date: string
  readonly time: string
}

/**
 * The volume widget. `value` is 0..100 (the slider's unit); `muted` drives the
 * icon and the disabled slider. `showSlider` lets the same descriptor express
 * the bar's icon-only indicator and the panel's slider row.
 */
export interface DesktopAudioItem extends DesktopItemBase, DesktopSlot {
  readonly kind: "audio"
  readonly value: number
  readonly muted: boolean
  readonly label?: string
  readonly tooltip?: string
  readonly iconSize?: number
  readonly active?: boolean
  readonly showSlider?: boolean
}

/**
 * The settings/panel opener. It resolves art like any slot, but it is a
 * distinct kind so a renderer can wire "toggle the panel" without inventing a
 * second slot registry.
 */
export interface DesktopPanelOpenerItem extends DesktopItemBase, DesktopSlot {
  readonly kind: "panel-opener"
  readonly tooltip?: string
  readonly active?: boolean
}

export type DesktopBarItem =
  | DesktopIconItem
  | DesktopWorkspacesItem
  | DesktopClockItem
  | DesktopAudioItem
  | DesktopPanelOpenerItem

/** One connectivity row: icon + title/sub + optional chevron. */
export interface DesktopConnectivityRow extends DesktopItemBase, DesktopSlot {
  readonly kind: "row"
  readonly title: string
  readonly subtitle?: string
  readonly iconSize?: number
  readonly chevron?: boolean
  readonly active?: boolean
  readonly tooltip?: string
}

/** One audio row: the Sound control in the panel, with the same row chrome. */
export interface DesktopAudioRow extends DesktopItemBase, DesktopSlot {
  readonly kind: "audio"
  readonly title: string
  readonly subtitle?: string
  readonly iconSize?: number
  readonly value: number
  readonly muted: boolean
  readonly tooltip?: string
}

export type DesktopPanelRow = DesktopConnectivityRow | DesktopAudioRow

/** The open panel: a title, ordered rows, and its own visibility condition. */
export interface DesktopPanelDescriptor extends DesktopItemBase {
  readonly title?: string
  readonly rows: readonly DesktopPanelRow[]
}

// --- panel definitions (REQ-151) -----------------------------------------
//
// The singular `panel` above is the "open now" connectivity panel from
// REQ-022. `panels` is the full inventory: every settings page and popup the
// bar can open, as data. The bar emits it from the same table it renders from;
// the workbench iterates it and renders each one inert. Nothing here names an
// app service, a handler or a subprocess.

/**
 * The visual family a panel belongs to. It selects the bar's markup
 * vocabulary (`.settings-*`, `.wifi-head`, `.bt-head`, `.audio-*`, …). It is
 * presentation identity, not app identity.
 */
export type DesktopPanelFamily =
  | "settings"
  | "wifi"
  | "bluetooth"
  | "battery"
  | "audio"
  | "tray"

/** What position the panel has in the surface hierarchy. */
export type DesktopPanelRole = "main" | "page" | "popover"

/**
 * The bar control that opens a panel. `nodeId` is the id of a descriptor bar
 * item (e.g. `network`) OR of a control inside another panel (e.g. the sound
 * panel's gear); `openStateKey` is the state flag the bar sets while it is up.
 */
export interface DesktopPanelTrigger {
  readonly nodeId: string
  readonly openStateKey?: string
}

/** The one leading control of a panel header (switch, gear, reading). */
export interface DesktopPanelHeader {
  readonly title: string
  /** Secondary line under the title (Wi-Fi/Bluetooth "connected to …"). */
  readonly subtitle?: string
  /** The header's own icon slot (wifi/bt rune, battery glyph). */
  readonly slot?: DesktopSlot
  /** Settings sub-page: a back affordance precedes the title. */
  readonly back?: boolean
  /** Trailing control rendered by `renderDesktopPanel`. */
  readonly control?: DesktopPanelControl
  /** Additional trailing controls, in order (switch + gear). */
  readonly controls?: readonly DesktopPanelControl[]
  /** Right-aligned header value (battery reading). */
  readonly reading?: string
}

/** A slider control: level glyph + 0..100 track, the Sound/Display card body. */
export interface DesktopSliderControl extends DesktopItemBase, DesktopSlot {
  readonly kind: "slider"
  /** Optional caption above the track (the card title does not repeat it). */
  readonly label?: string
  readonly value: number
  readonly min?: number
  readonly max?: number
  readonly step?: number
  readonly muted?: boolean
  readonly iconSize?: number
  readonly tooltip?: string
}

/** A switch row: label (+ optional sub) with the backend switch trailing. */
export interface DesktopSwitchControl extends DesktopItemBase {
  readonly kind: "switch"
  readonly label: string
  readonly subtitle?: string
  readonly value: boolean
  /** Declared when the row also carries a glyph. */
  readonly slot?: DesktopSlot
  readonly disabled?: boolean
}

/** One option of a segmented control (chips, variant rail, deck tabs). */
export interface DesktopSegmentOption {
  readonly id: string
  readonly label: string
  readonly active?: boolean
}

/** A segmented control: `chip` (settings chips) or `variant` (battery rail). */
export interface DesktopSegmentedControl extends DesktopItemBase {
  readonly kind: "segmented"
  readonly variant?: "chip" | "variant"
  readonly label?: string
  readonly options: readonly DesktopSegmentOption[]
}

/** An action button: primary (`join`), ghost (`cancel`) or mini tile. */
export interface DesktopButtonControl extends DesktopItemBase {
  readonly kind: "button"
  readonly label: string
  readonly subtitle?: string
  readonly style?: "primary" | "ghost" | "mini"
  readonly disabled?: boolean
  readonly slot?: DesktopSlot
}

/** A path chip: one filesystem path with an optional note. */
export interface DesktopPathChipControl extends DesktopItemBase {
  readonly kind: "path-chip"
  readonly path: string
  readonly note?: string
}

/**
 * The power glyph that IS the switch: two rendered variants of one slot.
 * `stateKey` is the on-state key; `offStateKey` the off-state key.
 */
export interface DesktopIconToggleControl extends DesktopItemBase, DesktopSlot {
  readonly kind: "icon-toggle"
  readonly value: boolean
  readonly offStateKey: string
  readonly iconSize?: number
  readonly tooltip?: string
}

export type DesktopPanelControl =
  | DesktopSliderControl
  | DesktopSwitchControl
  | DesktopSegmentedControl
  | DesktopButtonControl
  | DesktopPathChipControl
  | DesktopIconToggleControl

/** A key/value spec row (`.settings-detail-row`). */
export interface DesktopDetailElement extends DesktopItemBase {
  readonly kind: "detail"
  readonly label: string
  readonly value: string
}

/** A section label (`.settings-section-label` / `.wifi-list-title`). */
export interface DesktopSectionHeaderElement extends DesktopItemBase {
  readonly kind: "section-header"
  readonly title: string
  /** Optional trailing count, e.g. the known-networks tally. */
  readonly count?: string
}

/** A horizontal rule (`.settings-divider`). */
export interface DesktopDividerElement extends DesktopItemBase {
  readonly kind: "divider"
}

/** An empty/off state: glyph, title, copy and an optional action. */
export interface DesktopEmptyElement extends DesktopItemBase {
  readonly kind: "empty"
  readonly title: string
  readonly body?: string
  readonly actionLabel?: string
  readonly slot?: DesktopSlot
}

/** A large primary reading plus its secondary line. */
export interface DesktopHeroElement extends DesktopItemBase {
  readonly kind: "hero"
  readonly variant?: "battery" | "audio"
  readonly primary: string
  readonly secondary?: string
}

/** A collapsible section: header row plus its own nested elements. */
export interface DesktopDisclosureElement extends DesktopItemBase {
  readonly kind: "disclosure"
  readonly title: string
  readonly count?: string
  readonly expanded: boolean
  readonly elements: readonly DesktopPanelElement[]
}

/** The pinned footer row that deep-links out to the owning app. */
export interface DesktopFooterElement extends DesktopItemBase, DesktopSlot {
  readonly kind: "footer-row"
  readonly title: string
  readonly note?: string
  /** Trailing hint text (`Open`, the chevron). */
  readonly hint?: string
}

/** Everything that can appear inside a panel section. */
export type DesktopPanelElement =
  | DesktopConnectivityRow
  | DesktopAudioRow
  | DesktopDetailElement
  | DesktopSectionHeaderElement
  | DesktopDividerElement
  | DesktopEmptyElement
  | DesktopHeroElement
  | DesktopDisclosureElement
  | DesktopFooterElement
  | DesktopPanelControl

/** How a section groups its elements. */
export type DesktopPanelSectionKind =
  | "card"
  | "tile"
  | "list"
  | "plain"
  | "disclosure"

/** One ordered section of a panel (a card, a tile, a list, a disclosure). */
export interface DesktopPanelSection extends DesktopItemBase {
  readonly kind: DesktopPanelSectionKind
  readonly title?: string
  /** The tile's subtitle / a section's secondary line. */
  readonly subtitle?: string
  readonly class?: string
  /** `disclosure` sections only: whether the body is open. */
  readonly expanded?: boolean
  readonly visibleWhen?: DesktopCondition
  readonly elements: readonly DesktopPanelElement[]
}

/**
 * One panel/popup in the bar's inventory. `trigger` names the bar control that
 * opens it; `parent` puts a sub-page or an in-panel popover under its owner.
 */
export interface DesktopPanelDefinition extends DesktopItemBase {
  readonly title: string
  readonly family: DesktopPanelFamily
  readonly role: DesktopPanelRole
  /** Root body class; the host supplies `.${family}-surface` around it. */
  readonly class?: string
  readonly trigger?: DesktopPanelTrigger
  readonly parent?: string
  readonly width?: number
  /** True when typed input can appear (password/interval entries). */
  readonly keyboard?: boolean
  /** Wrap the body sections in the panel's scroller (popups do). */
  readonly scroll?: boolean
  readonly visibleWhen?: DesktopCondition
  readonly header?: DesktopPanelHeader
  readonly sections: readonly DesktopPanelSection[]
  readonly footer?: readonly DesktopPanelElement[]
}

/** The three bar sections, in render order. Missing sections are empty. */
export interface DesktopBarSections {
  readonly start: readonly DesktopBarItem[]
  readonly center: readonly DesktopBarItem[]
  readonly end: readonly DesktopBarItem[]
}

/**
 * The single descriptor type the bar emits and the workbench consumes. It is
 * JSON-serialisable by construction (no functions, no class instances).
 */
export interface DesktopBarDescriptor {
  readonly schemaVersion: typeof DESKTOP_DESCRIPTOR_SCHEMA_VERSION
  readonly sections: DesktopBarSections
  readonly panel: DesktopPanelDescriptor
  /**
   * The full panel inventory (REQ-151): every settings page and popup the bar
   * can open. Optional so a REQ-022 descriptor stays valid.
   */
  readonly panels?: readonly DesktopPanelDefinition[]
  /** Values the conditions read. The bar emits its live snapshot here. */
  readonly state?: DesktopState
  /** Per-descriptor overrides of the chrome metrics. */
  readonly metrics?: Partial<DesktopMetrics>
}

/** Resolve a descriptor's metrics against the 48/28/340/44/20 defaults. */
export function desktopMetrics(
  descriptor?: Pick<DesktopBarDescriptor, "metrics">,
): DesktopMetrics {
  return { ...DESKTOP_METRICS, ...(descriptor?.metrics ?? {}) }
}

/**
 * Resolve one condition against a state snapshot. A missing key compares as
 * `undefined`, so an `equals` test is false rather than throwing.
 */
export function isDesktopVisible(
  condition: DesktopCondition | undefined,
  state: DesktopState = {},
): boolean {
  if (condition === undefined) return true
  switch (condition.kind) {
    case "always":
      return true
    case "equals":
      return state[condition.key] === condition.value
    case "not":
      return !isDesktopVisible(condition.condition, state)
  }
}

/** Whether a placed item/row is visible in the descriptor's current state. */
export function isDesktopItemVisible(
  item: Pick<DesktopItemBase, "visibleWhen">,
  state: DesktopState = {},
): boolean {
  return isDesktopVisible(item.visibleWhen, state)
}

/** Every bar item in order, tagged with its section. */
export function desktopBarItems(
  descriptor: DesktopBarDescriptor,
): ReadonlyArray<{ section: "start" | "center" | "end"; item: DesktopBarItem }> {
  return (["start", "center", "end"] as const).flatMap((section) =>
    descriptor.sections[section].map((item) => ({ section, item })),
  )
}

/** The declared panel inventory, or an empty list for a REQ-022 descriptor. */
export function desktopPanels(
  descriptor: Pick<DesktopBarDescriptor, "panels">,
): readonly DesktopPanelDefinition[] {
  return descriptor.panels ?? []
}

/** One panel by id, or undefined. */
export function desktopPanel(
  descriptor: Pick<DesktopBarDescriptor, "panels">,
  id: string,
): DesktopPanelDefinition | undefined {
  return desktopPanels(descriptor).find((panel) => panel.id === id)
}

/** Panels opened directly by a given bar/control node id. */
export function desktopPanelsForTrigger(
  descriptor: Pick<DesktopBarDescriptor, "panels">,
  nodeId: string,
): readonly DesktopPanelDefinition[] {
  return desktopPanels(descriptor).filter(
    (panel) => panel.trigger?.nodeId === nodeId,
  )
}

/** Every panel element in a panel, depth-first (disclosures included). */
export function desktopPanelElements(
  panel: DesktopPanelDefinition,
): readonly DesktopPanelElement[] {
  const walk = (
    elements: readonly DesktopPanelElement[],
  ): DesktopPanelElement[] =>
    elements.flatMap((element) =>
      element.kind === "disclosure"
        ? [element, ...walk(element.elements)]
        : [element],
    )
  return [
    ...panel.sections.flatMap((section) => walk(section.elements)),
    ...walk(panel.footer ?? []),
  ]
}

/** A descriptor validation failure, carrying every issue found. */
export class DesktopDescriptorError extends Error {
  readonly issues: readonly string[]

  constructor(issues: readonly string[]) {
    super(`invalid desktop bar descriptor: ${issues.join("; ")}`)
    this.name = "DesktopDescriptorError"
    this.issues = issues
  }
}

const ITEM_KINDS: ReadonlySet<string> = new Set([
  "icon",
  "workspaces",
  "clock",
  "audio",
  "panel-opener",
])

const ROW_KINDS: ReadonlySet<string> = new Set(["row", "audio"])

/** Validate an unknown value as a `DesktopBarDescriptor`; returns every issue. */
export function validateDesktopDescriptor(value: unknown): string[] {
  const issues: string[] = []
  if (!isRecord(value)) return ["descriptor must be an object"]

  if (value.schemaVersion !== DESKTOP_DESCRIPTOR_SCHEMA_VERSION) {
    issues.push(
      `schemaVersion must be ${DESKTOP_DESCRIPTOR_SCHEMA_VERSION}, got ${String(
        value.schemaVersion,
      )}`,
    )
  }

  const ids = new Set<string>()
  const claim = (id: unknown, path: string): void => {
    if (typeof id !== "string" || id.length === 0) {
      issues.push(`${path}.id must be a non-empty string`)
      return
    }
    if (ids.has(id)) issues.push(`${path}.id duplicates "${id}"`)
    ids.add(id)
  }

  if (!isRecord(value.sections)) {
    issues.push("sections must be an object")
  } else {
    for (const section of ["start", "center", "end"] as const) {
      const entries = value.sections[section]
      if (!Array.isArray(entries)) {
        issues.push(`sections.${section} must be an array`)
        continue
      }
      entries.forEach((entry, index) => {
        validateItem(entry, `sections.${section}[${index}]`, claim, issues)
      })
    }
  }

  if (!isRecord(value.panel)) {
    issues.push("panel must be an object")
  } else {
    claim(value.panel.id, "panel")
    validateCondition(value.panel.visibleWhen, "panel.visibleWhen", issues)
    if (!Array.isArray(value.panel.rows)) {
      issues.push("panel.rows must be an array")
    } else {
      value.panel.rows.forEach((row, index) => {
        validateRow(row, `panel.rows[${index}]`, claim, issues)
      })
    }
  }

  if (value.state !== undefined) {
    if (!isRecord(value.state)) {
      issues.push("state must be an object when present")
    } else {
      for (const [key, entry] of Object.entries(value.state)) {
        if (!isStateValue(entry)) {
          issues.push(`state.${key} must be a string, number or boolean`)
        }
      }
    }
  }

  if (value.panels !== undefined) {
    if (!Array.isArray(value.panels)) {
      issues.push("panels must be an array when present")
    } else {
      value.panels.forEach((entry, index) => {
        validatePanel(entry, `panels[${index}]`, claim, issues)
      })
    }
  }

  if (value.metrics !== undefined) {
    if (!isRecord(value.metrics)) {
      issues.push("metrics must be an object when present")
    } else {
      for (const [key, entry] of Object.entries(value.metrics)) {
        if (!(key in DESKTOP_METRICS)) {
          issues.push(`metrics.${key} is not a known metric`)
          continue
        }
        if (typeof entry !== "number" || !Number.isFinite(entry) || entry <= 0) {
          issues.push(`metrics.${key} must be a positive finite number`)
        }
      }
    }
  }

  return issues
}

/** Validate and narrow a value to `DesktopBarDescriptor`, or throw. */
export function parseDesktopDescriptor(value: unknown): DesktopBarDescriptor {
  const issues = validateDesktopDescriptor(value)
  if (issues.length > 0) throw new DesktopDescriptorError(issues)
  return value as DesktopBarDescriptor
}

function validateItem(
  value: unknown,
  path: string,
  claim: (id: unknown, path: string) => void,
  issues: string[],
): void {
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return
  }
  claim(value.id, path)
  validateCondition(value.visibleWhen, `${path}.visibleWhen`, issues)

  if (typeof value.kind !== "string" || !ITEM_KINDS.has(value.kind)) {
    issues.push(`${path}.kind is unknown: ${String(value.kind)}`)
    return
  }

  switch (value.kind) {
    case "workspaces":
      if (!isPositiveInteger(value.count)) {
        issues.push(`${path}.count must be a positive integer`)
      }
      if (!isPositiveInteger(value.active)) {
        issues.push(`${path}.active must be a positive integer`)
      }
      return
    case "clock":
      requireString(value, "date", path, issues)
      requireString(value, "time", path, issues)
      return
    case "icon":
    case "audio":
    case "panel-opener":
      validateSlot(value, path, issues)
      if (value.kind === "audio") {
        requireRange(value.value, 0, 100, `${path}.value`, issues)
        if (typeof value.muted !== "boolean") {
          issues.push(`${path}.muted must be a boolean`)
        }
      }
      return
  }
}

function validateRow(
  value: unknown,
  path: string,
  claim: (id: unknown, path: string) => void,
  issues: string[],
): void {
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return
  }
  claim(value.id, path)
  validateCondition(value.visibleWhen, `${path}.visibleWhen`, issues)
  validateSlot(value, path, issues)
  requireString(value, "title", path, issues)

  if (typeof value.kind !== "string" || !ROW_KINDS.has(value.kind)) {
    issues.push(`${path}.kind is unknown: ${String(value.kind)}`)
    return
  }
  if (value.kind === "audio") {
    requireRange(value.value, 0, 100, `${path}.value`, issues)
    if (typeof value.muted !== "boolean") {
      issues.push(`${path}.muted must be a boolean`)
    }
  }
}

const PANEL_FAMILIES: ReadonlySet<string> = new Set([
  "settings",
  "wifi",
  "bluetooth",
  "battery",
  "audio",
  "tray",
])

const PANEL_ROLES: ReadonlySet<string> = new Set(["main", "page", "popover"])

const PANEL_SECTION_KINDS: ReadonlySet<string> = new Set([
  "card",
  "tile",
  "list",
  "plain",
  "disclosure",
])

const ELEMENT_KINDS: ReadonlySet<string> = new Set([
  "row",
  "audio",
  "detail",
  "section-header",
  "divider",
  "empty",
  "hero",
  "disclosure",
  "footer-row",
  "slider",
  "switch",
  "segmented",
  "button",
  "path-chip",
  "icon-toggle",
])

function validatePanel(
  value: unknown,
  path: string,
  claim: (id: unknown, path: string) => void,
  issues: string[],
): void {
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return
  }
  claim(value.id, path)
  requireString(value, "title", path, issues)
  validateCondition(value.visibleWhen, `${path}.visibleWhen`, issues)
  if (typeof value.family !== "string" || !PANEL_FAMILIES.has(value.family)) {
    issues.push(`${path}.family is unknown: ${String(value.family)}`)
  }
  if (typeof value.role !== "string" || !PANEL_ROLES.has(value.role)) {
    issues.push(`${path}.role is unknown: ${String(value.role)}`)
  }
  if (value.class !== undefined && typeof value.class !== "string") {
    issues.push(`${path}.class must be a string when present`)
  }
  if (value.parent !== undefined && typeof value.parent !== "string") {
    issues.push(`${path}.parent must be a string when present`)
  }
  if (value.width !== undefined && !isPositiveInteger(value.width)) {
    issues.push(`${path}.width must be a positive integer`)
  }
  if (value.keyboard !== undefined && typeof value.keyboard !== "boolean") {
    issues.push(`${path}.keyboard must be a boolean when present`)
  }
  if (value.scroll !== undefined && typeof value.scroll !== "boolean") {
    issues.push(`${path}.scroll must be a boolean when present`)
  }

  if (value.trigger !== undefined) {
    if (!isRecord(value.trigger)) {
      issues.push(`${path}.trigger must be an object`)
    } else {
      if (
        typeof value.trigger.nodeId !== "string" ||
        value.trigger.nodeId.length === 0
      ) {
        issues.push(`${path}.trigger.nodeId must be a non-empty string`)
      }
      if (
        value.trigger.openStateKey !== undefined &&
        typeof value.trigger.openStateKey !== "string"
      ) {
        issues.push(`${path}.trigger.openStateKey must be a string when present`)
      }
    }
  }

  if (value.header !== undefined) {
    validatePanelHeader(value.header, `${path}.header`, claim, issues)
  }

  if (!Array.isArray(value.sections)) {
    issues.push(`${path}.sections must be an array`)
  } else {
    value.sections.forEach((section, index) => {
      validateSection(section, `${path}.sections[${index}]`, claim, issues)
    })
  }

  if (value.footer !== undefined) {
    if (!Array.isArray(value.footer)) {
      issues.push(`${path}.footer must be an array when present`)
    } else {
      value.footer.forEach((element, index) => {
        validatePanelElement(element, `${path}.footer[${index}]`, claim, issues)
      })
    }
  }
}

function validatePanelHeader(
  value: unknown,
  path: string,
  claim: (id: unknown, path: string) => void,
  issues: string[],
): void {
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return
  }
  requireString(value, "title", path, issues)
  for (const key of ["subtitle", "reading"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "string") {
      issues.push(`${path}.${key} must be a string when present`)
    }
  }
  if (value.back !== undefined && typeof value.back !== "boolean") {
    issues.push(`${path}.back must be a boolean when present`)
  }
  if (value.slot !== undefined) {
    if (!isRecord(value.slot)) issues.push(`${path}.slot must be an object`)
    else validateSlot(value.slot, `${path}.slot`, issues)
  }
  if (value.control !== undefined) {
    validatePanelElement(value.control, `${path}.control`, claim, issues)
  }
  if (value.controls !== undefined) {
    if (!Array.isArray(value.controls)) {
      issues.push(`${path}.controls must be an array when present`)
    } else {
      value.controls.forEach((entry, index) => {
        validatePanelElement(entry, `${path}.controls[${index}]`, claim, issues)
      })
    }
  }
}

function validateSection(
  value: unknown,
  path: string,
  claim: (id: unknown, path: string) => void,
  issues: string[],
): void {
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return
  }
  claim(value.id, path)
  if (
    typeof value.kind !== "string" ||
    !PANEL_SECTION_KINDS.has(value.kind)
  ) {
    issues.push(`${path}.kind is unknown: ${String(value.kind)}`)
  }
  for (const key of ["title", "subtitle", "class"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "string") {
      issues.push(`${path}.${key} must be a string when present`)
    }
  }
  if (value.expanded !== undefined && typeof value.expanded !== "boolean") {
    issues.push(`${path}.expanded must be a boolean when present`)
  }
  validateCondition(value.visibleWhen, `${path}.visibleWhen`, issues)
  if (!Array.isArray(value.elements)) {
    issues.push(`${path}.elements must be an array`)
    return
  }  value.elements.forEach((element, index) => {
    validatePanelElement(element, `${path}.elements[${index}]`, claim, issues)
  })
}

function validatePanelElement(
  value: unknown,
  path: string,
  claim: (id: unknown, path: string) => void,
  issues: string[],
): void {
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return
  }
  claim(value.id, path)
  if (typeof value.kind !== "string" || !ELEMENT_KINDS.has(value.kind)) {
    issues.push(`${path}.kind is unknown: ${String(value.kind)}`)
    return
  }
  validateCondition(value.visibleWhen, `${path}.visibleWhen`, issues)

  switch (value.kind) {
    case "row":
    case "audio":
      validateRow(value, path, () => undefined, issues)
      return

    case "slider": {
      validateSlot(value, path, issues)
      const min = typeof value.min === "number" ? value.min : 0
      const max = typeof value.max === "number" ? value.max : 100
      if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
        issues.push(`${path}.min/max must be finite with min < max`)
      }
      requireRange(value.value, min, max, `${path}.value`, issues)
      if (value.muted !== undefined && typeof value.muted !== "boolean") {
        issues.push(`${path}.muted must be a boolean when present`)
      }
      return
    }

    case "switch":
      requireString(value, "label", path, issues)
      if (value.subtitle !== undefined && typeof value.subtitle !== "string") {
        issues.push(`${path}.subtitle must be a string when present`)
      }
      if (typeof value.value !== "boolean") {
        issues.push(`${path}.value must be a boolean`)
      }
      validateOptionalSlot(value, path, issues)
      return

    case "segmented": {
      if (
        value.variant !== undefined &&
        value.variant !== "chip" &&
        value.variant !== "variant"
      ) {
        issues.push(`${path}.variant must be chip or variant when present`)
      }
      if (!Array.isArray(value.options) || value.options.length === 0) {
        issues.push(`${path}.options must be a non-empty array`)
        return
      }
      value.options.forEach((option, index) => {
        if (!isRecord(option)) {
          issues.push(`${path}.options[${index}] must be an object`)
          return
        }
        if (typeof option.id !== "string" || option.id.length === 0) {
          issues.push(`${path}.options[${index}].id must be a non-empty string`)
        }
        requireString(option, "label", `${path}.options[${index}]`, issues)
        if (option.active !== undefined && typeof option.active !== "boolean") {
          issues.push(`${path}.options[${index}].active must be a boolean`)
        }
      })
      return
    }

    case "button": {
      requireString(value, "label", path, issues)
      if (
        value.style !== undefined &&
        value.style !== "primary" &&
        value.style !== "ghost" &&
        value.style !== "mini"
      ) {
        issues.push(`${path}.style must be primary, ghost or mini`)
      }
      if (value.disabled !== undefined && typeof value.disabled !== "boolean") {
        issues.push(`${path}.disabled must be a boolean when present`)
      }
      validateOptionalSlot(value, path, issues)
      return
    }

    case "path-chip":
      requireString(value, "path", path, issues)
      if (value.note !== undefined && typeof value.note !== "string") {
        issues.push(`${path}.note must be a string when present`)
      }
      return

    case "icon-toggle":
      validateSlot(value, path, issues)
      if (typeof value.value !== "boolean") {
        issues.push(`${path}.value must be a boolean`)
      }
      if (typeof value.offStateKey !== "string" || value.offStateKey.length === 0) {
        issues.push(`${path}.offStateKey must be a non-empty string`)
      }
      return

    case "detail":
      requireString(value, "label", path, issues)
      requireString(value, "value", path, issues)
      return

    case "section-header":
      requireString(value, "title", path, issues)
      if (value.count !== undefined && typeof value.count !== "string") {
        issues.push(`${path}.count must be a string when present`)
      }
      return

    case "divider":
      return

    case "empty":
      requireString(value, "title", path, issues)
      for (const key of ["body", "actionLabel"] as const) {
        if (value[key] !== undefined && typeof value[key] !== "string") {
          issues.push(`${path}.${key} must be a string when present`)
        }
      }
      validateOptionalSlot(value, path, issues)
      return

    case "hero":
      if (
        value.variant !== undefined &&
        value.variant !== "battery" &&
        value.variant !== "audio"
      ) {
        issues.push(`${path}.variant must be battery or audio when present`)
      }
      requireString(value, "primary", path, issues)
      if (value.secondary !== undefined && typeof value.secondary !== "string") {
        issues.push(`${path}.secondary must be a string when present`)
      }
      return

    case "disclosure":
      requireString(value, "title", path, issues)
      if (value.count !== undefined && typeof value.count !== "string") {
        issues.push(`${path}.count must be a string when present`)
      }
      if (typeof value.expanded !== "boolean") {
        issues.push(`${path}.expanded must be a boolean`)
      }
      if (!Array.isArray(value.elements)) {
        issues.push(`${path}.elements must be an array`)
        return
      }
      value.elements.forEach((element, index) => {
        validatePanelElement(element, `${path}.elements[${index}]`, claim, issues)
      })
      return

    case "footer-row":
      validateSlot(value, path, issues)
      requireString(value, "title", path, issues)
      for (const key of ["note", "hint"] as const) {
        if (value[key] !== undefined && typeof value[key] !== "string") {
          issues.push(`${path}.${key} must be a string when present`)
        }
      }
      return
  }
}

function validateOptionalSlot(
  value: Record<string, unknown>,
  path: string,
  issues: string[],
): void {
  if (value.slot === undefined) return
  if (!isRecord(value.slot)) {
    issues.push(`${path}.slot must be an object when present`)
    return
  }
  validateSlot(value.slot, `${path}.slot`, issues)
}

function validateSlot(value: Record<string, unknown>, path: string, issues: string[]): void {
  if (typeof value.group !== "string" || value.group.length === 0) {
    issues.push(`${path}.group must be a non-empty string`)
  }
  if (!isIconSurface(value.surface)) {
    issues.push(`${path}.surface must be one of wallpaper, dark-glass, solid`)
  }
  if (typeof value.stateKey !== "string" || value.stateKey.length === 0) {
    issues.push(`${path}.stateKey must be a non-empty string`)
  }
}

function validateCondition(value: unknown, path: string, issues: string[]): void {
  if (value === undefined) return
  if (!isRecord(value)) {
    issues.push(`${path} must be a condition object`)
    return
  }
  switch (value.kind) {
    case "always":
      return
    case "equals":
      if (typeof value.key !== "string" || value.key.length === 0) {
        issues.push(`${path}.key must be a non-empty string`)
      }
      if (!isStateValue(value.value)) {
        issues.push(`${path}.value must be a string, number or boolean`)
      }
      return
    case "not":
      validateCondition(value.condition, `${path}.condition`, issues)
      return
    default:
      issues.push(`${path}.kind is unknown: ${String(value.kind)}`)
  }
}

function requireString(
  value: Record<string, unknown>,
  key: string,
  path: string,
  issues: string[],
): void {
  if (typeof value[key] !== "string") issues.push(`${path}.${key} must be a string`)
}

function requireRange(
  value: unknown,
  min: number,
  max: number,
  path: string,
  issues: string[],
): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    issues.push(`${path} must be a number in [${min}, ${max}]`)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isStateValue(value: unknown): value is DesktopStateValue {
  return (
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  )
}

function isPositiveInteger(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value > 0
}
