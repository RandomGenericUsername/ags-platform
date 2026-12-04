/**
 * The per-app consumer manifest (doc 118 §4; REQ-149).
 *
 * `icons.json` says what art exists. A CONSUMER manifest says what one app
 * draws: its slots (the only places an icon is bound), its panels (built from
 * the standard element catalog) and the names of the code functions that feed
 * them. The app owns the logic; the manifest owns the structure. The bench and
 * the engine read the same authored file, so there is no second declaration to
 * drift (doc 118 §2).
 *
 * A consumer manifest is versioned `1`, JSON/YAML-serialisable, and shaped:
 *
 *   {
 *     "version": 1,
 *     "id": "bar",
 *     "slots": [
 *       { "id": "bar-audio", "group": "volume", "surface": "wallpaper",
 *         "state": "volumeStateKey", "size": 28 }
 *     ],
 *     "panels": [
 *       { "id": "panel-audio", "label": "Sound panel",
 *         "trigger": { "slot": "bar-audio", "open": "audioOpen" },
 *         "elements": [
 *           { "kind": "section-header", "id": "panel-audio-output-header",
 *             "text": "Output" },
 *           { "kind": "slider", "id": "panel-audio-output-slider",
 *             "group": "volume", "surface": "dark-glass",
 *             "state": "volumeStateKey", "value": "volumePercent" }
 *         ] }
 *     ]
 *   }
 *
 * Two seams are deliberate:
 *
 * - A slot (and an icon-bearing element) carries either `state` (the name of a
 *   registered state function) or `variant` (a literal corpus variant). Exactly
 *   one, never both.
 * - `text` is a literal label; `value`, `condition` and `action` name registered
 *   value/condition/action functions. `readConsumerManifest` never invents a
 *   live value.
 *
 * `lintConsumerManifest` checks the corpus facts the document cannot know on
 * its own (the group exists, serves the slot's surface and declares the style);
 * `lintConsumerNames` checks every code name against the app's build-time
 * `consumer-registry.json` (read with `readConsumerRegistry`). The app's tests
 * wire the two together; the engine uses the same readers on the installed
 * manifest.
 *
 * The standard catalog (doc 118 §4.2) is the closed set of element kinds a
 * bench may compose without code. Anything else is a `component` reference:
 * bespoke app code, declared but not creatable.
 *
 * PURE: no `gi://*`, no `ags/*`; stock-runner testable.
 */
import {
  ICON_SURFACES,
  iconGroupSurfaces,
  isIconSurface,
  type IconGroup,
  type IconSurface,
} from "./icon-source.ts"

/** The manifest version this contract implements. */
export const CONSUMER_MANIFEST_VERSION = 1

/**
 * The standard element catalog (doc 118 §4.2), in contract order. A panel may
 * be composed only from these kinds; anything bespoke is `component`.
 */
export const CONSUMER_ELEMENT_KINDS = [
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
] as const

export type ConsumerElementKind = (typeof CONSUMER_ELEMENT_KINDS)[number]

/** Whether `value` is one of the standard element kinds. */
export function isConsumerElementKind(
  value: unknown,
): value is ConsumerElementKind {
  return (
    typeof value === "string" &&
    (CONSUMER_ELEMENT_KINDS as readonly string[]).includes(value)
  )
}

/** The four buckets of an app's build-time `consumer-registry.json`. */
export const CONSUMER_REGISTRY_KEYS = [
  "states",
  "values",
  "conditions",
  "actions",
] as const

export type ConsumerRegistryKey = (typeof CONSUMER_REGISTRY_KEYS)[number]

/** A malformed consumer manifest/registry. Named so a catch can tell it from a bug. */
export class ConsumerManifestError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ConsumerManifestError"
  }
}

/**
 * The icon fields a slot or an icon-bearing element may carry. A binding is
 * EITHER an inline `(group, surface, state|variant)` address OR a reference to
 * a declared slot (`slot`); `readConsumerManifest` enforces exactly one form.
 * The fields are optional at the type level because `switch`/`button`/`empty`
 * may be declared without a glyph; the required kinds are enforced by the
 * reader.
 */
export interface ConsumerIconBinding {
  /** The corpus group (starts with `group/`, without `group/` prefix). */
  readonly group?: string
  /** Where the glyph sits; the skin bakes that surface's ink. */
  readonly surface?: IconSurface
  /** A registered state function name (exactly one of state/variant). */
  readonly state?: string
  /** A literal corpus variant name (exactly one of state/variant). */
  readonly variant?: string
  /** An explicit style; defaults to the group's `surface_styles[surface]`. */
  readonly style?: string
  /** The painted glyph size in pixels. */
  readonly size?: number
  /** Reference to a declared slot instead of repeating the inline address. */
  readonly slot?: string
}

/** A slot: the only place an icon is bound inside a consumer. */
export interface ConsumerSlotBase {
  readonly id: string
  readonly group: string
  readonly surface: IconSurface
  /**
   * The visual place this slot occupies. Slots with the same `spot` are MODES
   * of one visual place (the bar's Network switches between `wifi`,
   * `wifi-status` and `ethernet`); a slot without `spot` is its own place, keyed
   * by its `id`. The value is shared, never unique.
   */
  readonly spot?: string
  /** An explicit style; defaults to `surface_styles[surface]`, else `styles[0]`. */
  readonly style?: string
  readonly size?: number
}

/** A slot binds exactly one of a registered state function or a literal variant. */
export type ConsumerSlot = ConsumerSlotBase &
  (
    | { readonly state: string; readonly variant?: never }
    | { readonly variant: string; readonly state?: never }
  )

/** The control that opens a panel: a slot or element id, plus the open flag. */
export interface ConsumerTrigger {
  /** The id of a declared slot or panel element that opens this panel. */
  readonly slot: string
  /** The registered state flag the app sets while the panel is up. */
  readonly open: string
}

interface ConsumerElementBase {
  readonly id: string
}

/** A row: an icon plus a label and optional live value. */
export interface ConsumerRowElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "row"
  readonly text?: string
  readonly value?: string
  readonly condition?: string
  readonly action?: string
}

/** A bare icon: the glyph IS the element. */
export interface ConsumerIconElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "icon"
  readonly condition?: string
  readonly action?: string
}

/** A volume/brightness style slider. */
export interface ConsumerSliderElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "slider"
  readonly text?: string
  readonly value: string
  readonly condition?: string
  readonly action?: string
}

/** A labelled switch row; the glyph is optional. */
export interface ConsumerSwitchElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "switch"
  readonly text?: string
  readonly value: string
  readonly condition?: string
  readonly action?: string
}

/** The glyph that IS the toggle: two rows of one slot. */
export interface ConsumerIconToggleElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "icon-toggle"
  readonly text?: string
  readonly value: string
  readonly condition?: string
  readonly action?: string
}

/** An action button; the glyph is optional. */
export interface ConsumerButtonElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "button"
  readonly text?: string
  readonly condition?: string
  readonly action?: string
}

/** A collapsible section: a header plus nested standard elements. */
export interface ConsumerDisclosureElement extends ConsumerElementBase {
  readonly kind: "disclosure"
  readonly text?: string
  readonly condition?: string
  readonly elements: readonly ConsumerElement[]
}

/** A section label. */
export interface ConsumerSectionHeaderElement extends ConsumerElementBase {
  readonly kind: "section-header"
  readonly text: string
  readonly condition?: string
}

/** A large primary reading plus its secondary line. */
export interface ConsumerHeroElement extends ConsumerElementBase {
  readonly kind: "hero"
  readonly text?: string
  readonly value: string
  readonly condition?: string
}

/** One option of a segmented control. */
export interface ConsumerSegmentOption {
  readonly id: string
  readonly text: string
}

/** A chip rail / variant selector. */
export interface ConsumerSegmentedElement extends ConsumerElementBase {
  readonly kind: "segmented"
  readonly text?: string
  readonly value: string
  readonly options: readonly ConsumerSegmentOption[]
  readonly condition?: string
  readonly action?: string
}

/** An empty/off state; the glyph is optional. */
export interface ConsumerEmptyElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "empty"
  readonly text?: string
  readonly condition?: string
  readonly action?: string
}

/** The pinned footer row that deep-links out to the owning app. */
export interface ConsumerFooterRowElement
  extends ConsumerElementBase,
    ConsumerIconBinding {
  readonly kind: "footer-row"
  readonly text?: string
  readonly condition?: string
  readonly action?: string
}

/**
 * A bespoke reference: app code the catalog cannot express. Declared so the
 * descriptor is complete; NOT creatable from the bench.
 */
export interface ConsumerComponentElement extends ConsumerElementBase {
  readonly kind: "component"
  /** The app component's registered name. */
  readonly component: string
  readonly text?: string
  readonly condition?: string
  readonly action?: string
}

/** Every standard element kind plus the bespoke component escape hatch. */
export type ConsumerElement =
  | ConsumerRowElement
  | ConsumerIconElement
  | ConsumerSliderElement
  | ConsumerSwitchElement
  | ConsumerIconToggleElement
  | ConsumerButtonElement
  | ConsumerDisclosureElement
  | ConsumerSectionHeaderElement
  | ConsumerHeroElement
  | ConsumerSegmentedElement
  | ConsumerEmptyElement
  | ConsumerFooterRowElement
  | ConsumerComponentElement

/** One panel: a trigger, optional parent/visibility and ordered elements. */
export interface ConsumerPanel {
  readonly id: string
  readonly label: string
  readonly trigger: ConsumerTrigger
  /** The parent panel this one is a page of. */
  readonly parent?: string
  /** A registered condition name controlling visibility. */
  readonly visibleWhen?: string
  readonly elements: readonly ConsumerElement[]
}

/** A non-AGS file consumer declared in the same manifest (doc 118 §4.4). */
export interface ConsumerScript {
  readonly id: string
  readonly group: string
  /** A literal variant that must exist in the group. */
  readonly variant: string
}

/** One app's complete consumer manifest. */
export interface ConsumerManifest {
  readonly version: typeof CONSUMER_MANIFEST_VERSION
  readonly id: string
  readonly slots: readonly ConsumerSlot[]
  readonly panels: readonly ConsumerPanel[]
  readonly scripts?: readonly ConsumerScript[]
}

/** The app's build-time `consumer-registry.json` (doc 118 §4.3). */
export interface ConsumerRegistry {
  readonly states: readonly string[]
  readonly values: readonly string[]
  readonly conditions: readonly string[]
  readonly actions: readonly string[]
}

/** One manifest/corpus/registry mismatch. */
export interface ConsumerManifestIssue {
  readonly consumer: string
  readonly where: string
  readonly message: string
}

//: Consumer ids, slot ids, panel ids and element ids are kebab-case slugs.
const CONSUMER_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

const TOP_LEVEL_KEYS = ["version", "id", "slots", "panels", "scripts"] as const
const SLOT_KEYS = [
  "id",
  "group",
  "surface",
  "spot",
  "state",
  "variant",
  "style",
  "size",
] as const
const PANEL_KEYS = [
  "id",
  "label",
  "trigger",
  "parent",
  "visibleWhen",
  "elements",
] as const
const TRIGGER_KEYS = ["slot", "open"] as const
const SCRIPT_KEYS = ["id", "group", "variant"] as const
const SEGMENT_KEYS = ["id", "text"] as const

const ICON_KEYS = [
  "group",
  "surface",
  "state",
  "variant",
  "style",
  "size",
  "slot",
] as const

/** Per-kind allowed keys: unknown keys are refused, so this map is complete. */
const ELEMENT_KEYS: Readonly<Record<ConsumerElementKind, readonly string[]>> =
  Object.freeze({
    row: ["kind", "id", ...ICON_KEYS, "text", "value", "condition", "action"],
    icon: ["kind", "id", ...ICON_KEYS, "condition", "action"],
    slider: [
      "kind",
      "id",
      ...ICON_KEYS,
      "text",
      "value",
      "condition",
      "action",
    ],
    switch: [
      "kind",
      "id",
      ...ICON_KEYS,
      "text",
      "value",
      "condition",
      "action",
    ],
    "icon-toggle": [
      "kind",
      "id",
      ...ICON_KEYS,
      "text",
      "value",
      "condition",
      "action",
    ],
    button: ["kind", "id", ...ICON_KEYS, "text", "condition", "action"],
    disclosure: ["kind", "id", "text", "condition", "elements"],
    "section-header": ["kind", "id", "text", "condition"],
    hero: ["kind", "id", "text", "value", "condition"],
    segmented: ["kind", "id", "text", "value", "options", "condition", "action"],
    empty: ["kind", "id", ...ICON_KEYS, "text", "condition", "action"],
    "footer-row": [
      "kind",
      "id",
      ...ICON_KEYS,
      "text",
      "condition",
      "action",
    ],
    component: ["kind", "id", "component", "text", "condition", "action"],
  })

/** The kinds whose glyph is part of the element, not an optional decoration. */
const ICON_REQUIRED = new Set<ConsumerElementKind>([
  "row",
  "icon",
  "slider",
  "icon-toggle",
  "footer-row",
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readNonEmptyString(value: unknown, where: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ConsumerManifestError(
      `${where} must be a non-empty string, got ${JSON.stringify(value)}`,
    )
  }
  return value
}

function readOptionalString(
  value: unknown,
  where: string,
): string | undefined {
  if (value === undefined) return undefined
  return readNonEmptyString(value, where)
}

function readOptionalSize(
  value: unknown,
  where: string,
): number | undefined {
  if (value === undefined) return undefined
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value <= 0
  ) {
    throw new ConsumerManifestError(
      `${where} must be a positive integer, got ${JSON.stringify(value)}`,
    )
  }
  return value
}

function rejectUnknownKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  where: string,
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new ConsumerManifestError(
        `${where}: unknown key ${JSON.stringify(key)} (allowed: ${allowed.join(", ")})`,
      )
    }
  }
}

function registerId(seen: Set<string>, id: string, where: string): void {
  if (seen.has(id)) {
    throw new ConsumerManifestError(
      `${where}: id ${JSON.stringify(id)} is declared more than once`,
    )
  }
  seen.add(id)
}

function readSlot(value: unknown, where: string): ConsumerSlot {
  if (!isRecord(value)) {
    throw new ConsumerManifestError(`${where} must be an object`)
  }
  rejectUnknownKeys(value, SLOT_KEYS, where)

  const id = readNonEmptyString(value.id, `${where} "id"`)
  const group = readNonEmptyString(value.group, `${where} "group"`)
  const surface = value.surface
  if (!isIconSurface(surface)) {
    throw new ConsumerManifestError(
      `${where}: "surface" is ${surface === undefined ? "missing" : JSON.stringify(surface)}, expected one of ${ICON_SURFACES.join(", ")}`,
    )
  }

  const state = value.state
  const variant = value.variant
  if ((state === undefined) === (variant === undefined)) {
    throw new ConsumerManifestError(
      `${where}: a slot carries exactly one of "state" (a registered state function) or "variant" (a literal variant)`,
    )
  }

  const style = readOptionalString(value.style, `${where} "style"`)
  const size = readOptionalSize(value.size, `${where} "size"`)
  const spot = readOptionalString(value.spot, `${where} "spot"`)

  if (state !== undefined) {
    return {
      id,
      group,
      surface,
      state: readNonEmptyString(state, `${where} "state"`),
      ...(spot === undefined ? {} : { spot }),
      ...(style === undefined ? {} : { style }),
      ...(size === undefined ? {} : { size }),
    }
  }
  return {
    id,
    group,
    surface,
    variant: readNonEmptyString(variant, `${where} "variant"`),
    ...(spot === undefined ? {} : { spot }),
    ...(style === undefined ? {} : { style }),
    ...(size === undefined ? {} : { size }),
  }
}

/**
 * Read the icon half of an element. A `slot` reference is exclusive; an inline
 * binding repeats the slot address and declares exactly one state/variant.
 * Returns `undefined` when the element has no glyph and `required` is false.
 */
function readIconBinding(
  value: Record<string, unknown>,
  where: string,
  required: boolean,
): ConsumerIconBinding | undefined {
  const hasInline =
    value.group !== undefined ||
    value.surface !== undefined ||
    value.state !== undefined ||
    value.variant !== undefined ||
    value.style !== undefined ||
    value.size !== undefined
  const slot = value.slot

  if (slot !== undefined) {
    if (hasInline) {
      throw new ConsumerManifestError(
        `${where}: an icon is either a "slot" reference or an inline group/surface binding, never both`,
      )
    }
    return { slot: readNonEmptyString(slot, `${where} "slot"`) }
  }

  if (!hasInline && !required) return undefined
  if (!hasInline) {
    throw new ConsumerManifestError(
      `${where}: this element needs an icon: "slot", or "group"/"surface" plus exactly one of "state"/"variant"`,
    )
  }

  const group = readNonEmptyString(value.group, `${where} "group"`)
  const surface = value.surface
  if (!isIconSurface(surface)) {
    throw new ConsumerManifestError(
      `${where}: "surface" is ${surface === undefined ? "missing" : JSON.stringify(surface)}, expected one of ${ICON_SURFACES.join(", ")}`,
    )
  }
  const state = value.state
  const variant = value.variant
  if ((state === undefined) === (variant === undefined)) {
    throw new ConsumerManifestError(
      `${where}: an icon binding carries exactly one of "state" or "variant"`,
    )
  }
  const style = readOptionalString(value.style, `${where} "style"`)
  const size = readOptionalSize(value.size, `${where} "size"`)
  const common = {
    group,
    surface,
    ...(style === undefined ? {} : { style }),
    ...(size === undefined ? {} : { size }),
  }
  return state !== undefined
    ? { ...common, state: readNonEmptyString(state, `${where} "state"`) }
    : { ...common, variant: readNonEmptyString(variant, `${where} "variant"`) }
}

function readSegmentOptions(
  value: unknown,
  where: string,
): readonly ConsumerSegmentOption[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ConsumerManifestError(
      `${where}: "options" must be a non-empty array`,
    )
  }
  const options: ConsumerSegmentOption[] = []
  const ids = new Set<string>()
  value.forEach((entry, index) => {
    const at = `${where} option ${index}`
    if (!isRecord(entry)) {
      throw new ConsumerManifestError(`${at} must be an object`)
    }
    rejectUnknownKeys(entry, SEGMENT_KEYS, at)
    const id = readNonEmptyString(entry.id, `${at} "id"`)
    registerId(ids, id, at)
    options.push({
      id,
      text: readNonEmptyString(entry.text, `${at} "text"`),
    })
  })
  return Object.freeze(options)
}

function readElement(
  value: unknown,
  where: string,
  ids: Set<string>,
): ConsumerElement {
  if (!isRecord(value)) {
    throw new ConsumerManifestError(`${where} must be an object`)
  }
  const kind = value.kind
  if (!isConsumerElementKind(kind)) {
    throw new ConsumerManifestError(
      `${where}: element kind is ${kind === undefined ? "missing" : JSON.stringify(kind)}, expected one of ${CONSUMER_ELEMENT_KINDS.join(", ")}`,
    )
  }
  rejectUnknownKeys(value, ELEMENT_KEYS[kind], where)

  const id = readNonEmptyString(value.id, `${where} "id"`)
  registerId(ids, id, where)

  if (kind === "disclosure") {
    const text = readOptionalString(value.text, `${where} "text"`)
    const condition = readOptionalString(value.condition, `${where} "condition"`)
    const raw = value.elements
    if (!Array.isArray(raw) || raw.length === 0) {
      throw new ConsumerManifestError(
        `${where}: a disclosure "elements" must be a non-empty array`,
      )
    }
    const elements = raw.map((entry, index) =>
      readElement(entry, `${where} element ${index}`, ids),
    )
    return {
      kind,
      id,
      ...(text === undefined ? {} : { text }),
      ...(condition === undefined ? {} : { condition }),
      elements: Object.freeze(elements) as readonly ConsumerElement[],
    }
  }

  if (kind === "section-header") {
    return {
      kind,
      id,
      text: readNonEmptyString(value.text, `${where} "text"`),
      ...(value.condition === undefined
        ? {}
        : { condition: readNonEmptyString(value.condition, `${where} "condition"`) }),
    }
  }

  if (kind === "hero") {
    return {
      kind,
      id,
      value: readNonEmptyString(value.value, `${where} "value"`),
      ...(value.text === undefined
        ? {}
        : { text: readNonEmptyString(value.text, `${where} "text"`) }),
      ...(value.condition === undefined
        ? {}
        : { condition: readNonEmptyString(value.condition, `${where} "condition"`) }),
    }
  }

  if (kind === "segmented") {
    return {
      kind,
      id,
      value: readNonEmptyString(value.value, `${where} "value"`),
      options: readSegmentOptions(value.options, where),
      ...(value.text === undefined
        ? {}
        : { text: readNonEmptyString(value.text, `${where} "text"`) }),
      ...(value.condition === undefined
        ? {}
        : { condition: readNonEmptyString(value.condition, `${where} "condition"`) }),
      ...(value.action === undefined
        ? {}
        : { action: readNonEmptyString(value.action, `${where} "action"`) }),
    }
  }

  if (kind === "component") {
    return {
      kind,
      id,
      component: readNonEmptyString(value.component, `${where} "component"`),
      ...(value.text === undefined
        ? {}
        : { text: readNonEmptyString(value.text, `${where} "text"`) }),
      ...(value.condition === undefined
        ? {}
        : { condition: readNonEmptyString(value.condition, `${where} "condition"`) }),
      ...(value.action === undefined
        ? {}
        : { action: readNonEmptyString(value.action, `${where} "action"`) }),
    }
  }

  // Every remaining kind is icon-bearing (required or optional).
  const binding = readIconBinding(value, where, ICON_REQUIRED.has(kind))
  const text = readOptionalString(value.text, `${where} "text"`)
  const condition = readOptionalString(value.condition, `${where} "condition"`)
  const action = readOptionalString(value.action, `${where} "action"`)

  if (kind === "slider" || kind === "switch" || kind === "icon-toggle") {
    return {
      kind,
      id,
      ...binding,
      value: readNonEmptyString(value.value, `${where} "value"`),
      ...(text === undefined ? {} : { text }),
      ...(condition === undefined ? {} : { condition }),
      ...(action === undefined ? {} : { action }),
    }
  }

  if (kind === "row") {
    const liveValue = readOptionalString(value.value, `${where} "value"`)
    return {
      kind,
      id,
      ...binding,
      ...(text === undefined ? {} : { text }),
      ...(liveValue === undefined ? {} : { value: liveValue }),
      ...(condition === undefined ? {} : { condition }),
      ...(action === undefined ? {} : { action }),
    }
  }

  // icon | button | empty | footer-row
  return {
    kind,
    id,
    ...binding,
    ...(text === undefined ? {} : { text }),
    ...(condition === undefined ? {} : { condition }),
    ...(action === undefined ? {} : { action }),
  } as ConsumerElement
}

function readTrigger(value: unknown, where: string): ConsumerTrigger {
  if (!isRecord(value)) {
    throw new ConsumerManifestError(`${where} must be an object`)
  }
  rejectUnknownKeys(value, TRIGGER_KEYS, where)
  return {
    slot: readNonEmptyString(value.slot, `${where} "slot"`),
    open: readNonEmptyString(value.open, `${where} "open"`),
  }
}

function readPanel(
  value: unknown,
  where: string,
  ids: Set<string>,
  panelIds: Set<string>,
  elementIds: Set<string>,
): ConsumerPanel {
  if (!isRecord(value)) {
    throw new ConsumerManifestError(`${where} must be an object`)
  }
  rejectUnknownKeys(value, PANEL_KEYS, where)

  const id = readNonEmptyString(value.id, `${where} "id"`)
  registerId(ids, id, where)
  registerId(panelIds, id, where)

  const label = readNonEmptyString(value.label, `${where} "label"`)
  const trigger = readTrigger(value.trigger, `${where} "trigger"`)
  const parent = readOptionalString(value.parent, `${where} "parent"`)
  const visibleWhen = readOptionalString(
    value.visibleWhen,
    `${where} "visibleWhen"`,
  )

  if (!Array.isArray(value.elements)) {
    throw new ConsumerManifestError(
      `${where}: "elements" must be an array`,
    )
  }
  const elements = value.elements.map((entry, index) => {
    const element = readElement(entry, `${where} element ${index}`, ids)
    elementIds.add(element.id)
    return element
  })

  return {
    id,
    label,
    trigger,
    ...(parent === undefined ? {} : { parent }),
    ...(visibleWhen === undefined ? {} : { visibleWhen }),
    elements: Object.freeze(elements) as readonly ConsumerElement[],
  }
}

function readScript(
  value: unknown,
  where: string,
  ids: Set<string>,
): ConsumerScript {
  if (!isRecord(value)) {
    throw new ConsumerManifestError(`${where} must be an object`)
  }
  rejectUnknownKeys(value, SCRIPT_KEYS, where)
  const id = readNonEmptyString(value.id, `${where} "id"`)
  registerId(ids, id, where)
  return {
    id,
    group: readNonEmptyString(value.group, `${where} "group"`),
    variant: readNonEmptyString(value.variant, `${where} "variant"`),
  }
}

/**
 * Validate and type one consumer manifest (doc 118 §4).
 *
 * Enforced: the version, the consumer's id, a single id namespace for slots,
 * panels and elements, exactly one of state/variant per slot (and per inline
 * element binding), the standard element catalog, trigger/parent resolution,
 * and NO unknown keys at any level.
 *
 * Corpus-backed facts (group existence/surface/style, script variant) are the
 * job of `lintConsumerManifest`; code-name facts are `lintConsumerNames`.
 * Throws `ConsumerManifestError` on any shape violation.
 */
export function readConsumerManifest(value: unknown): ConsumerManifest {
  if (!isRecord(value)) {
    throw new ConsumerManifestError(
      `consumer manifest must be an object, got ${Array.isArray(value) ? "an array" : typeof value}`,
    )
  }
  rejectUnknownKeys(value, TOP_LEVEL_KEYS, "consumer manifest")

  const version = value.version
  if (version !== CONSUMER_MANIFEST_VERSION) {
    throw new ConsumerManifestError(
      `consumer manifest version ${JSON.stringify(version)} is not supported: this contract implements version ${CONSUMER_MANIFEST_VERSION}`,
    )
  }

  const id = readNonEmptyString(value.id, "consumer manifest \"id\"")
  if (!CONSUMER_ID.test(id)) {
    throw new ConsumerManifestError(
      `consumer id ${JSON.stringify(id)} is not a kebab-case slug`,
    )
  }

  if (!Array.isArray(value.slots)) {
    throw new ConsumerManifestError(
      `consumer "${id}": "slots" must be an array`,
    )
  }
  if (!Array.isArray(value.panels)) {
    throw new ConsumerManifestError(
      `consumer "${id}": "panels" must be an array`,
    )
  }

  const ids = new Set<string>()
  const slotIds = new Set<string>()
  const panelIds = new Set<string>()
  const elementIds = new Set<string>()

  const slots = value.slots.map((entry, index) => {
    const slot = readSlot(entry, `consumer "${id}": slot ${index}`)
    registerId(ids, slot.id, `consumer "${id}": slot ${index}`)
    slotIds.add(slot.id)
    return slot
  })

  const panels = value.panels.map((entry, index) =>
    readPanel(
      entry,
      `consumer "${id}": panel ${index}`,
      ids,
      panelIds,
      elementIds,
    ),
  )

  // A trigger may reference any slot or element anywhere in the manifest.
  for (const panel of panels) {
    if (!slotIds.has(panel.trigger.slot) && !elementIds.has(panel.trigger.slot)) {
      throw new ConsumerManifestError(
        `consumer "${id}": panel ${JSON.stringify(panel.id)} trigger names ${JSON.stringify(panel.trigger.slot)}, which is neither a declared slot nor a panel element`,
      )
    }
  }

  const panelsById = new Map(panels.map((panel) => [panel.id, panel]))
  for (const panel of panels) {
    if (panel.parent === undefined) continue
    const parent = panelsById.get(panel.parent)
    if (parent === undefined) {
      throw new ConsumerManifestError(
        `consumer "${id}": panel ${JSON.stringify(panel.id)} parent ${JSON.stringify(panel.parent)} is not a declared panel`,
      )
    }
    if (panel.parent === panel.id) {
      throw new ConsumerManifestError(
        `consumer "${id}": panel ${JSON.stringify(panel.id)} cannot be its own parent`,
      )
    }
  }
  // Parent cycles would make the panel tree unrenderable; refuse them here.
  for (const panel of panels) {
    const chain = new Set<string>()
    let cursor: ConsumerPanel | undefined = panel
    while (cursor?.parent !== undefined) {
      if (chain.has(cursor.id)) {
        throw new ConsumerManifestError(
          `consumer "${id}": panel parent chain starting at ${JSON.stringify(panel.id)} is cyclic`,
        )
      }
      chain.add(cursor.id)
      cursor = panelsById.get(cursor.parent)
    }
  }

  let scripts: readonly ConsumerScript[] | undefined
  if (value.scripts !== undefined) {
    if (!Array.isArray(value.scripts)) {
      throw new ConsumerManifestError(
        `consumer "${id}": "scripts" must be an array of script declarations`,
      )
    }
    scripts = Object.freeze(
      value.scripts.map((entry, index) =>
        readScript(entry, `consumer "${id}": script ${index}`, ids),
      ),
    ) as readonly ConsumerScript[]
  }

  return Object.freeze({
    version: CONSUMER_MANIFEST_VERSION,
    id,
    slots: Object.freeze(slots) as readonly ConsumerSlot[],
    panels: Object.freeze(panels) as readonly ConsumerPanel[],
    ...(scripts === undefined ? {} : { scripts }),
  })
}

function readNameList(value: unknown, where: string): readonly string[] {
  if (!Array.isArray(value)) {
    throw new ConsumerManifestError(`${where} must be an array of names`)
  }
  const names: string[] = []
  for (const entry of value) {
    const name = readNonEmptyString(entry, `${where} entry`)
    if (names.includes(name)) {
      throw new ConsumerManifestError(
        `${where} lists ${JSON.stringify(name)} twice`,
      )
    }
    names.push(name)
  }
  return Object.freeze(names) as readonly string[]
}

/**
 * Validate and type the app's build-time `consumer-registry.json`:
 *
 *   { "states": ["volumeStateKey"], "values": ["volumePercent"],
 *     "conditions": ["audioSettingsOpen"], "actions": ["openAudioSettings"] }
 *
 * All four buckets are required (possibly empty); unknown keys and duplicate
 * names are refused. This is the artifact `lintConsumerNames` checks against.
 */
export function readConsumerRegistry(value: unknown): ConsumerRegistry {
  if (!isRecord(value)) {
    throw new ConsumerManifestError(
      "consumer registry must be an object with states/values/conditions/actions",
    )
  }
  rejectUnknownKeys(value, CONSUMER_REGISTRY_KEYS, "consumer registry")

  const registry = {} as Record<ConsumerRegistryKey, readonly string[]>
  for (const key of CONSUMER_REGISTRY_KEYS) {
    registry[key] = readNameList(value[key], `consumer registry "${key}"`)
  }

  return Object.freeze({
    states: registry.states,
    values: registry.values,
    conditions: registry.conditions,
    actions: registry.actions,
  })
}

/** A corpus view: the by-name map or a `Map` (same shape as `IconProvider.group`). */
export type ConsumerIconGroups =
  | Readonly<Record<string, IconGroup>>
  | ReadonlyMap<string, IconGroup>

function lookupGroup(
  groups: ConsumerIconGroups,
  name: string,
): IconGroup | undefined {
  if (groups instanceof Map) return groups.get(name)
  return (groups as Readonly<Record<string, IconGroup>>)[name]
}

interface BindingFacts {
  readonly group: string
  readonly surface: IconSurface
  readonly style?: string
  readonly variant?: string
}

function bindingFacts(
  binding: ConsumerIconBinding,
): BindingFacts | undefined {
  if (binding.group === undefined || binding.surface === undefined) {
    return undefined
  }
  return {
    group: binding.group,
    surface: binding.surface,
    ...(binding.style === undefined ? {} : { style: binding.style }),
    ...(binding.variant === undefined ? {} : { variant: binding.variant }),
  }
}

function iconElements(
  elements: readonly ConsumerElement[],
): readonly ConsumerElement[] {
  const all: ConsumerElement[] = []
  for (const element of elements) {
    all.push(element)
    if (element.kind === "disclosure") {
      all.push(...iconElements(element.elements))
    }
  }
  return all
}

/** The icon fields of an element, for the kinds that can carry a glyph. */
function iconBindingOf(
  element: ConsumerElement,
): ConsumerIconBinding | undefined {
  switch (element.kind) {
    case "row":
    case "icon":
    case "slider":
    case "switch":
    case "icon-toggle":
    case "button":
    case "empty":
    case "footer-row":
      return element
    default:
      return undefined
  }
}

interface ElementCodeNames {
  readonly state?: string
  readonly value?: string
  readonly condition?: string
  readonly action?: string
}

/** The registered code names an element may carry. */
function elementCodeNames(element: ConsumerElement): ElementCodeNames {
  switch (element.kind) {
    case "row":
      return {
        state: element.state,
        value: element.value,
        condition: element.condition,
        action: element.action,
      }
    case "icon":
      return {
        state: element.state,
        condition: element.condition,
        action: element.action,
      }
    case "slider":
    case "switch":
    case "icon-toggle":
      return {
        state: element.state,
        value: element.value,
        condition: element.condition,
        action: element.action,
      }
    case "button":
    case "empty":
    case "footer-row":
      return {
        state: element.state,
        condition: element.condition,
        action: element.action,
      }
    case "disclosure":
      return { condition: element.condition }
    case "section-header":
      return { condition: element.condition }
    case "hero":
      return { value: element.value, condition: element.condition }
    case "segmented":
      return {
        value: element.value,
        condition: element.condition,
        action: element.action,
      }
    case "component":
      return { condition: element.condition, action: element.action }
  }
}

/**
 * The corpus lint (doc 118 §6): every slot/script group must exist in the
 * installed icons manifest. A slot or inline element binding must serve its
 * declared surface, and an explicit style must be one the group declares.
 * Script variants must name a variant the group actually draws.
 *
 * Returns every issue in manifest order (slots, panels/elements, scripts); an
 * empty array is a clean manifest.
 */
export function lintConsumerManifest(
  manifest: ConsumerManifest,
  iconGroups: ConsumerIconGroups,
): readonly ConsumerManifestIssue[] {
  const issues: ConsumerManifestIssue[] = []
  const push = (where: string, message: string): void => {
    issues.push({ consumer: manifest.id, where, message })
  }

  const checkBinding = (
    facts: BindingFacts | undefined,
    where: string,
  ): void => {
    if (facts === undefined) return
    const group = lookupGroup(iconGroups, facts.group)
    if (group === undefined) {
      push(
        where,
        `consumer "${manifest.id}": ${where} names group ${JSON.stringify(facts.group)}, which the manifest does not declare`,
      )
      return
    }
    const served = iconGroupSurfaces(group)
    if (!served.includes(facts.surface)) {
      push(
        where,
        `consumer "${manifest.id}": ${where} binds group "${facts.group}" on surface "${facts.surface}", but the group serves [${served.join(", ")}]`,
      )
    }
    if (facts.style !== undefined) {
      const styles = group.styles
      if (styles === undefined || !styles.includes(facts.style)) {
        push(
          where,
          `consumer "${manifest.id}": ${where} names style ${JSON.stringify(facts.style)}, which group "${facts.group}" does not declare (declared: [${styles?.join(", ") ?? "none"}])`,
        )
      }
    }
    if (
      facts.variant !== undefined &&
      !group.variants.some((variant) => variant.name === facts.variant)
    ) {
      push(
        where,
        `consumer "${manifest.id}": ${where} names variant ${JSON.stringify(facts.variant)}, which group "${facts.group}" does not draw (variants: [${group.variants.map((variant) => variant.name).join(", ")}])`,
      )
    }
  }

  const slotsById = new Map(manifest.slots.map((slot) => [slot.id, slot]))

  for (const slot of manifest.slots) {
    const where = `slot ${JSON.stringify(slot.id)}`
    checkBinding(
      {
        group: slot.group,
        surface: slot.surface,
        ...(slot.style === undefined ? {} : { style: slot.style }),
        ...(slot.variant === undefined ? {} : { variant: slot.variant }),
      },
      where,
    )
  }

  for (const panel of manifest.panels) {
    for (const element of iconElements(panel.elements)) {
      const where = `panel ${JSON.stringify(panel.id)} element ${JSON.stringify(element.id)}`
      const binding = iconBindingOf(element)
      if (binding === undefined) continue
      if (binding.slot !== undefined) {
        const slot = slotsById.get(binding.slot)
        if (slot === undefined) {
          // Shape validation already resolved this; keep the lint honest if a
          // caller hand-builds a manifest object without the reader.
          push(
            where,
            `consumer "${manifest.id}": ${where} references slot ${JSON.stringify(binding.slot)}, which is not declared`,
          )
        }
        continue
      }
      checkBinding(bindingFacts(binding), where)
    }
  }

  for (const script of manifest.scripts ?? []) {
    const where = `script ${JSON.stringify(script.id)}`
    const group = lookupGroup(iconGroups, script.group)
    if (group === undefined) {
      push(
        where,
        `consumer "${manifest.id}": ${where} names group ${JSON.stringify(script.group)}, which the manifest does not declare`,
      )
      continue
    }
    if (!group.variants.some((variant) => variant.name === script.variant)) {
      push(
        where,
        `consumer "${manifest.id}": ${where} names variant ${JSON.stringify(script.variant)}, which group "${script.group}" does not draw (variants: [${group.variants.map((variant) => variant.name).join(", ")}])`,
      )
    }
  }

  return Object.freeze(issues) as readonly ConsumerManifestIssue[]
}

/**
 * The code-seam lint (doc 118 §4.3): every name the manifest uses must exist in
 * the app's `consumer-registry.json`. `state` names a state function, `value`
 * a value function, `condition` a condition, `action` an action; a panel's
 * `visibleWhen` is a condition and its trigger's `open` is the state flag the
 * app sets while the panel is up.
 *
 * A typo is a test failure here, not a blank glyph in production.
 */
export function lintConsumerNames(
  manifest: ConsumerManifest,
  registry: ConsumerRegistry,
): readonly ConsumerManifestIssue[] {
  const issues: ConsumerManifestIssue[] = []
  const registered = {
    states: new Set(registry.states),
    values: new Set(registry.values),
    conditions: new Set(registry.conditions),
    actions: new Set(registry.actions),
  } satisfies Record<ConsumerRegistryKey, ReadonlySet<string>>

  const check = (
    bucket: ConsumerRegistryKey,
    name: string,
    where: string,
  ): void => {
    if (!registered[bucket].has(name)) {
      issues.push({
        consumer: manifest.id,
        where,
        message: `consumer "${manifest.id}": ${where} names ${bucket.slice(0, -1)} ${JSON.stringify(name)}, which the consumer registry does not declare`,
      })
    }
  }

  const checkBinding = (
    binding: ElementCodeNames,
    where: string,
  ): void => {
    if (binding.state !== undefined) check("states", binding.state, where)
    // `variant` is a literal corpus row, not a registered name.
    if (binding.value !== undefined) check("values", binding.value, where)
    if (binding.condition !== undefined) {
      check("conditions", binding.condition, where)
    }
    if (binding.action !== undefined) check("actions", binding.action, where)
  }

  for (const slot of manifest.slots) {
    if (slot.state !== undefined) {
      check("states", slot.state, `slot ${JSON.stringify(slot.id)}`)
    }
  }

  const walk = (elements: readonly ConsumerElement[], panel: ConsumerPanel): void => {
    for (const element of elements) {
      const where = `panel ${JSON.stringify(panel.id)} element ${JSON.stringify(element.id)}`
      checkBinding(elementCodeNames(element), where)
      if (element.kind === "disclosure") walk(element.elements, panel)
    }
  }

  for (const panel of manifest.panels) {
    const where = `panel ${JSON.stringify(panel.id)}`
    if (panel.visibleWhen !== undefined) {
      check("conditions", panel.visibleWhen, where)
    }
    check("states", panel.trigger.open, `${where} trigger`)
    walk(panel.elements, panel)
  }

  return Object.freeze(issues) as readonly ConsumerManifestIssue[]
}
