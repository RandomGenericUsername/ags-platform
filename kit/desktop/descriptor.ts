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
