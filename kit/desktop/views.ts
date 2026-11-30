/**
 * The desktop kit's presentational components (REQ-022).
 *
 * These are RENDERLESS components: each returns a typed `DesktopNode` tree
 * rather than JSX. That keeps the whole presentational layer PURE (no `ags`,
 * no `gi://`, no JSX runtime), so the component contract and the inert/live
 * difference are unit-tested on a stock runner. `./render.tsx` is the ONE host
 * adapter that turns the same tree into AGS/GTK widgets.
 *
 * The bar and the icon workbench both consume THIS layer. The bar supplies
 * live icon sources and handlers; the workbench supplies fixture sources and
 * `inert: true`. Neither re-implements the widgets: the markup, classes,
 * metrics and inert behaviour live here once.
 *
 * Markup note: the class names are the bar's real vocabulary (`.widget`,
 * `.widget-icon`, `.workspace-indicator`, `.clock`, `.settings-*`, `.audio-*`),
 * so the existing `ags-bar/style.css` styles the components unchanged. The kit
 * stylesheet (`./style.css`) carries the same declarations for consumers that
 * do not ship the bar stylesheet.
 */

import type { IconSource, IconSurface } from "../../ports/icon-source.ts"
import {
  desktopMetrics,
  isDesktopItemVisible,
  type DesktopBarDescriptor,
  type DesktopBarItem,
  type DesktopMetrics,
} from "./descriptor.ts"

/**
 * A value that may be static or reactive. The host renderer reads accessors
 * inside a tracking scope; the pure tests read them directly. Components never
 * assume a reactive runtime.
 */
export type DesktopValue<T> = T | (() => T)

/** Read a static-or-accessor value without a reactive scope. */
export function readDesktopValue<T>(value: DesktopValue<T>): T {
  return typeof value === "function" ? (value as () => T)() : value
}

/** The GTK alignments a component may request, as data (no GTK import here). */
export type DesktopAlign = "start" | "center" | "end" | "fill"

/** Box orientation, as data. */
export type DesktopOrientation = "horizontal" | "vertical"

interface DesktopCommonProps {
  readonly class?: DesktopValue<string>
  readonly visible?: DesktopValue<boolean>
}

interface DesktopSizedProps {
  readonly widthRequest?: number
  readonly heightRequest?: number
}

export interface DesktopCenterBoxProps extends DesktopCommonProps, DesktopSizedProps {}

export interface DesktopBoxProps extends DesktopCommonProps, DesktopSizedProps {
  readonly spacing?: number
  readonly orientation?: DesktopOrientation
  readonly hexpand?: boolean
  readonly vexpand?: boolean
  readonly valign?: DesktopAlign
  readonly halign?: DesktopAlign
}

export interface DesktopButtonProps extends DesktopCommonProps, DesktopSizedProps {
  readonly tooltipText?: DesktopValue<string>
  readonly canFocus?: boolean
  readonly sensitive?: DesktopValue<boolean>
  readonly halign?: DesktopAlign
  readonly valign?: DesktopAlign
  readonly onClicked?: () => void
}

export interface DesktopLabelProps extends DesktopCommonProps {
  readonly label: DesktopValue<string>
  readonly xalign?: number
  readonly hexpand?: boolean
  readonly halign?: DesktopAlign
  readonly valign?: DesktopAlign
}

export interface DesktopImageProps extends DesktopCommonProps {
  readonly source: DesktopValue<IconSource | null>
  readonly pixelSize?: number
  readonly valign?: DesktopAlign
  readonly halign?: DesktopAlign
}

export interface DesktopSliderProps extends DesktopCommonProps {
  readonly value: DesktopValue<number>
  readonly min?: number
  readonly max?: number
  readonly step?: number
  readonly hexpand?: boolean
  readonly drawValue?: boolean
  readonly sensitive?: DesktopValue<boolean>
  readonly onChange?: (value: number) => void
}

export interface DesktopSwitchProps extends DesktopCommonProps, DesktopSizedProps {
  readonly active: DesktopValue<boolean>
  readonly sensitive?: DesktopValue<boolean>
  readonly onToggled?: (value: boolean) => void
}

/** Scroll policy, as data (no GTK import in the pure layer). */
export type DesktopScrollPolicy = "never" | "automatic" | "always"

export interface DesktopScrollProps extends DesktopCommonProps, DesktopSizedProps {
  readonly vscrollbar?: DesktopScrollPolicy
  readonly hscrollbar?: DesktopScrollPolicy
  readonly maxContentHeight?: number
  readonly propagateNaturalHeight?: boolean
  readonly propagateNaturalWidth?: boolean
}

interface DesktopNodeBase {
  /**
   * A stable, non-GTK identity for tests and workbench hit-testing. The host
   * renderer ignores it; the workbench uses it to map a rendered slot back to
   * its descriptor item.
   */
  readonly nodeId?: string
}

export interface DesktopCenterBoxNode extends DesktopNodeBase {
  readonly kind: "centerbox"
  readonly props: DesktopCenterBoxProps
  readonly start: readonly DesktopNode[]
  readonly center: readonly DesktopNode[]
  readonly end: readonly DesktopNode[]
}

export interface DesktopBoxNode extends DesktopNodeBase {
  readonly kind: "box"
  readonly props: DesktopBoxProps
  readonly children: readonly DesktopNode[]
}

export interface DesktopButtonNode extends DesktopNodeBase {
  readonly kind: "button"
  readonly props: DesktopButtonProps
  readonly children: readonly DesktopNode[]
}

export interface DesktopLabelNode extends DesktopNodeBase {
  readonly kind: "label"
  readonly props: DesktopLabelProps
}

export interface DesktopImageNode extends DesktopNodeBase {
  readonly kind: "image"
  readonly props: DesktopImageProps
}

export interface DesktopSliderNode extends DesktopNodeBase {
  readonly kind: "slider"
  readonly props: DesktopSliderProps
}

export interface DesktopSwitchNode extends DesktopNodeBase {
  readonly kind: "switch"
  readonly props: DesktopSwitchProps
}

export interface DesktopScrollNode extends DesktopNodeBase {
  readonly kind: "scroll"
  readonly props: DesktopScrollProps
  readonly child: DesktopNode
}

/** The typed presentational tree. It contains no host objects. */
export type DesktopNode =
  | DesktopCenterBoxNode
  | DesktopBoxNode
  | DesktopButtonNode
  | DesktopLabelNode
  | DesktopImageNode
  | DesktopSliderNode
  | DesktopSwitchNode
  | DesktopScrollNode

/** Join class parts, preserving reactivity when any part is an accessor. */
export function desktopClass(
  ...parts: ReadonlyArray<DesktopValue<string | null | undefined>>
): DesktopValue<string> | undefined {
  const clean = parts.filter(
    (part) => part !== undefined && part !== null && part !== "",
  )
  if (clean.length === 0) return undefined
  if (clean.every((part) => typeof part !== "function")) {
    return clean.join(" ")
  }
  return () => clean.map((part) => readDesktopValue(part) ?? "").filter(Boolean).join(" ")
}

// --- node constructors (private; the named components below are the API) ---

function box(
  props: DesktopBoxProps,
  children: readonly DesktopNode[],
  nodeId?: string,
): DesktopBoxNode {
  return { kind: "box", props, children, nodeId }
}

function button(
  props: DesktopButtonProps,
  children: readonly DesktopNode[],
  nodeId?: string,
): DesktopButtonNode {
  return { kind: "button", props, children, nodeId }
}

function label(props: DesktopLabelProps, nodeId?: string): DesktopLabelNode {
  return { kind: "label", props, nodeId }
}

function image(props: DesktopImageProps, nodeId?: string): DesktopImageNode {
  return { kind: "image", props, nodeId }
}

function slider(props: DesktopSliderProps, nodeId?: string): DesktopSliderNode {
  return { kind: "slider", props, nodeId }
}

function switchNode(
  props: DesktopSwitchProps,
  nodeId?: string,
): DesktopSwitchNode {
  return { kind: "switch", props, nodeId }
}

function scroll(
  props: DesktopScrollProps,
  child: DesktopNode,
  nodeId?: string,
): DesktopScrollNode {
  return { kind: "scroll", props, child, nodeId }
}

/**
 * The node constructors are exported for the panel layer (`./panels`), which
 * composes the same tree out of the same primitives. They stay the ONLY way a
 * node is built: the panels never return markup, they return these nodes.
 */
export {
  box as desktopBox,
  button as desktopButton,
  label as desktopLabel,
  image as desktopImage,
  slider as desktopSlider,
  switchNode as desktopSwitch,
  scroll as desktopScroll,
}

function labelText(value: DesktopValue<string | null>): DesktopValue<string> {
  return typeof value === "function" ? () => value() ?? "" : value ?? ""
}

function labelVisible(value: DesktopValue<string | null>): DesktopValue<boolean> {
  return typeof value === "function" ? () => value() !== null : value !== null
}

/** A state flag as a class name, preserving reactivity. */
function flagClass(
  value: DesktopValue<boolean> | undefined,
  name: string,
): DesktopValue<string | null> | null {
  if (value === undefined) return null
  if (typeof value === "function") return () => (value() ? name : null)
  return value ? name : null
}

// --- components ---

/** The centerbox shell: start/center/end sections, in that order. */
export interface BarShellProps {
  readonly start: readonly DesktopNode[]
  readonly center: readonly DesktopNode[]
  readonly end: readonly DesktopNode[]
  readonly class?: string
  /** Defaults to 0. The real bar sets 8 on the end section only. */
  readonly startSpacing?: number
  readonly centerSpacing?: number
  readonly endSpacing?: number
  readonly height?: number
  readonly visible?: DesktopValue<boolean>
  readonly inert?: boolean
}

export function BarShell(props: BarShellProps): DesktopCenterBoxNode {
  const inert = props.inert === true
  return {
    kind: "centerbox",
    nodeId: "bar",
    props: {
      class: desktopClass("centerbox", props.class, inert ? "is-inert" : null),
      heightRequest: props.height,
      visible: props.visible,
    },
    start: [
      box({ spacing: props.startSpacing ?? 0 }, props.start, "bar-start"),
    ],
    center: [
      box({ spacing: props.centerSpacing ?? 0 }, props.center, "bar-center"),
    ],
    end: [box({ spacing: props.endSpacing ?? 8 }, props.end, "bar-end")],
  }
}

/** The workspace indicator: one button per workspace, `active` filled. */
export interface WorkspaceIndicatorProps {
  readonly id?: string
  readonly count: number
  readonly active: number
  readonly inert?: boolean
  readonly onActivate?: (workspace: number) => void
}

export function WorkspaceIndicator(props: WorkspaceIndicatorProps): DesktopBoxNode {
  const inert = props.inert === true
  const children = Array.from({ length: props.count }, (_, index) => {
    const workspace = index + 1
    const active = workspace === props.active
    return button(
      {
        class: desktopClass(
          "workspace-btn",
          active ? "active" : null,
          inert ? "is-inert" : null,
        ),
        canFocus: !inert,
        sensitive: !inert,
        onClicked:
          inert || props.onActivate === undefined
            ? undefined
            : () => props.onActivate?.(workspace),
      },
      [label({ label: String(workspace) })],
      `${props.id ?? "workspaces"}:${workspace}`,
    )
  })

  return box(
    {
      class: desktopClass(
        "workspace-indicator",
        inert ? "is-inert" : null,
      ),
      spacing: 4,
    },
    children,
    props.id ?? "workspaces",
  )
}

/** The clock: date and time, as the bar's two labels. */
export interface ClockProps {
  readonly id?: string
  readonly date: string
  readonly time: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
}

export function Clock(props: ClockProps): DesktopBoxNode {
  const inert = props.inert === true
  return box(
    {
      class: desktopClass("clock", inert ? "is-inert" : null),
      spacing: 8,
      visible: props.visible,
    },
    [
      label({ label: props.date }),
      label({ label: props.time }),
    ],
    props.id ?? "clock",
  )
}

/**
 * One icon slot: a file/name `IconSource` at the requested size (28 by
 * default), with the bar's optional label and the shared widget shell.
 */
export interface IconSlotProps {
  readonly id?: string
  readonly source: DesktopValue<IconSource | null>
  readonly pixelSize?: number
  readonly label?: DesktopValue<string | null>
  readonly tooltip?: DesktopValue<string>
  readonly class?: string
  readonly stateClass?: DesktopValue<string | null>
  readonly active?: DesktopValue<boolean>
  readonly visible?: DesktopValue<boolean>
  readonly inert?: boolean
  readonly onActivate?: () => void
}

export function IconSlot(props: IconSlotProps): DesktopButtonNode {
  const inert = props.inert === true
  const children: DesktopNode[] = [
    image(
      {
        class: "widget-icon",
        pixelSize: props.pixelSize ?? 28,
        source: props.source,
      },
      `${props.id ?? "icon"}:image`,
    ),
  ]
  if (props.label !== undefined) {
    children.push(
      label(
        {
          label: labelText(props.label),
          visible: labelVisible(props.label),
        },
        `${props.id ?? "icon"}:label`,
      ),
    )
  }

  return button(
    {
      class: desktopClass(
        "widget",
        props.class,
        props.stateClass,
        flagClass(props.active, "active"),
        inert ? "is-inert" : null,
      ),
      visible: props.visible,
      tooltipText: props.tooltip,
      canFocus: !inert,
      sensitive: !inert,
      onClicked:
        inert || props.onActivate === undefined
          ? undefined
          : () => props.onActivate?.(),
    },
    [box({ spacing: 4 }, children, `${props.id ?? "icon"}:content`)],
    props.id ?? "icon",
  )
}

/**
 * The level control: one leading glyph + the level slider, optionally captioned.
 *
 * This is the ONE slider implementation. `AudioWidget` (bar/panel volume),
 * `AudioRow` (44px row) and the panel layer's `SliderControl` (Display/Sound
 * cards) all route through it.
 */
export interface LevelControlProps {
  readonly id?: string
  readonly icon: DesktopValue<IconSource | null>
  readonly value: DesktopValue<number>
  readonly min?: number
  readonly max?: number
  readonly step?: number
  readonly muted?: DesktopValue<boolean>
  readonly iconSize?: number
  /** Optional caption rendered above the track (Display/Sound cards). */
  readonly label?: string
  readonly tooltip?: string
  readonly class?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggleMute?: () => void
  readonly onChange?: (value: number) => void
}

export function LevelControl(props: LevelControlProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "level"
  const track = box(
    {
      class: desktopClass(
        "settings-slider",
        flagClass(props.muted, "audio-muted"),
        inert ? "is-inert" : null,
      ),
      spacing: 9,
      visible: props.label === undefined ? props.visible : true,
    },
    [
      muteButton(
        id,
        props.icon,
        props.iconSize ?? 17,
        props.tooltip ?? "Toggle mute",
        inert,
        props.onToggleMute,
      ),
      levelSlider(
        id,
        props.value,
        inert,
        props.onChange,
        props.min,
        props.max,
        props.step,
      ),
    ],
    props.label === undefined ? id : `${id}:control`,
  )

  if (props.label === undefined) return track

  return box(
    {
      class: desktopClass(props.class, inert ? "is-inert" : null),
      orientation: "vertical",
      spacing: 4,
      visible: props.visible,
    },
    [label({ label: props.label, xalign: 0 }, `${id}:label`), track],
    id,
  )
}

/**
 * The volume control: the speaker/volume icon and the level slider. This is the
 * panel's Sound control; `inert` removes both the mute click and the slider
 * input and dims the row.
 */
export interface AudioWidgetProps {
  readonly id?: string
  readonly icon: DesktopValue<IconSource | null>
  /** 0..100, the slider's unit. */
  readonly value: DesktopValue<number>
  readonly muted?: DesktopValue<boolean>
  readonly iconSize?: number
  readonly tooltip?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggleMute?: () => void
  readonly onChange?: (value: number) => void
}

export function AudioWidget(props: AudioWidgetProps): DesktopBoxNode {
  return LevelControl({
    id: props.id ?? "audio",
    icon: props.icon,
    value: props.value,
    muted: props.muted,
    iconSize: props.iconSize,
    tooltip: props.tooltip,
    visible: props.visible,
    inert: props.inert,
    onToggleMute: props.onToggleMute,
    onChange: props.onChange,
  })
}

/**
 * The audio row: the same control inside the panel's row chrome (44px row,
 * icon, title/sub). It reuses `muteButton`/`levelSlider` — there is no second
 * slider implementation.
 */
export interface AudioRowProps {
  readonly id?: string
  readonly icon: DesktopValue<IconSource | null>
  readonly title: string
  readonly subtitle?: string
  readonly value: DesktopValue<number>
  readonly muted?: DesktopValue<boolean>
  readonly iconSize?: number
  readonly rowHeight?: number
  readonly tooltip?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onActivate?: () => void
  readonly onToggleMute?: () => void
  readonly onChange?: (value: number) => void
}

export function AudioRow(props: AudioRowProps): DesktopButtonNode {
  const inert = props.inert === true
  return PanelRow({
    id: props.id,
    title: props.title,
    subtitle: props.subtitle,
    iconSize: props.iconSize,
    rowHeight: props.rowHeight,
    tooltip: props.tooltip,
    class: flagClass(props.muted, "audio-muted"),
    visible: props.visible,
    inert,
    onActivate: props.onActivate,
    leading: muteButton(
      props.id ?? "audio-row",
      props.icon,
      props.iconSize ?? 20,
      "Toggle mute",
      inert,
      props.onToggleMute,
    ),
    trailing: levelSlider(props.id ?? "audio-row", props.value, inert, props.onChange),
  })
}

/** The settings/panel opener, as the bar's gear icon affordance. */
export interface PanelOpenerProps {
  readonly id?: string
  readonly source: DesktopValue<IconSource | null>
  readonly pixelSize?: number
  readonly tooltip?: string
  readonly active?: DesktopValue<boolean>
  readonly visible?: DesktopValue<boolean>
  readonly inert?: boolean
  readonly onActivate?: () => void
}

export function PanelOpener(props: PanelOpenerProps): DesktopButtonNode {
  return IconSlot({
    id: props.id ?? "panel-opener",
    source: props.source,
    pixelSize: props.pixelSize ?? 28,
    tooltip: props.tooltip ?? "Settings",
    class: "settings-widget panel-opener",
    stateClass:
      props.active === undefined
        ? null
        : typeof props.active === "function"
          ? () => (readDesktopValue(props.active as DesktopValue<boolean>) ? "settings-open" : null)
          : props.active
            ? "settings-open"
            : null,
    visible: props.visible,
    inert: props.inert,
    onActivate: props.onActivate,
  })
}

/** The panel surface: title plus ordered rows. */
export interface PanelShellProps {
  readonly id?: string
  readonly title?: string
  readonly rows: readonly DesktopNode[]
  readonly class?: string
  readonly titleClass?: string
  readonly width?: number
  readonly visible?: DesktopValue<boolean>
  readonly inert?: boolean
}

export function PanelShell(props: PanelShellProps): DesktopBoxNode {
  const inert = props.inert === true
  const children: DesktopNode[] = []
  if (props.title !== undefined) {
    children.push(
      label(
        {
          class: props.titleClass ?? "panel-title",
          label: props.title,
          xalign: 0,
        },
        `${props.id ?? "panel"}:title`,
      ),
    )
  }
  children.push(...props.rows)

  return box(
    {
      class: desktopClass(
        "settings-surface",
        props.class,
        inert ? "is-inert" : null,
      ),
      orientation: "vertical",
      spacing: 8,
      widthRequest: props.width,
      visible: props.visible,
    },
    children,
    props.id ?? "panel",
  )
}

/**
 * One panel row: 44px by default, a 20px icon, title/sub and a chevron. The
 * same row chrome hosts the audio control via `leading`/`trailing`.
 */
export interface PanelRowProps {
  readonly id?: string
  readonly icon?: DesktopValue<IconSource | null>
  readonly leading?: DesktopNode
  readonly trailing?: DesktopNode
  readonly title: string
  readonly subtitle?: string
  readonly iconSize?: number
  readonly rowHeight?: number
  readonly chevron?: boolean
  readonly active?: boolean
  readonly tooltip?: string
  readonly class?: DesktopValue<string | null>
  readonly visible?: DesktopValue<boolean>
  readonly inert?: boolean
  readonly onActivate?: () => void
}

export function PanelRow(props: PanelRowProps): DesktopButtonNode {
  const inert = props.inert === true
  const iconSize = props.iconSize ?? 20
  const rowHeight = props.rowHeight ?? 44

  const leading =
    props.leading ??
    image(
      {
        class: "settings-net-signal panel-row-glyph",
        pixelSize: iconSize,
        source: props.icon ?? null,
      },
      `${props.id ?? "row"}:icon`,
    )

  const text = box(
    { orientation: "vertical", hexpand: true },
    [
      label({ class: "settings-net-name", label: props.title, xalign: 0 }),
      ...(props.subtitle === undefined
        ? []
        : [label({ class: "settings-net-sub", label: props.subtitle, xalign: 0 })]),
    ],
    `${props.id ?? "row"}:text`,
  )

  const trailing =
    props.trailing ??
    (props.chevron === false
      ? null
      : label(
          { class: "settings-chevron", label: "\u203A", valign: "center" },
          `${props.id ?? "row"}:chevron`,
        ))

  return button(
    {
      class: desktopClass(
        "settings-net",
        "panel-row",
        props.class,
        props.active ? "sel" : null,
        inert ? "is-inert" : null,
      ),
      heightRequest: rowHeight,
      visible: props.visible,
      tooltipText: props.tooltip,
      canFocus: !inert,
      sensitive: !inert,
      onClicked:
        inert || props.onActivate === undefined
          ? undefined
          : () => props.onActivate?.(),
    },
    [
      box(
        { spacing: 10 },
        [leading, text, ...(trailing === null ? [] : [trailing])],
        `${props.id ?? "row"}:content`,
      ),
    ],
    props.id ?? "row",
  )
}

// --- shared internals ---

/**
 * The backend switch (`settings-switch`), the bar's permission pill.
 *
 * `onToggled` receives the EXPLICIT next value, never a toggle: the bar's own
 * `WifiSwitch` filters backend echoes at the widget level, and that policy
 * stays in the app. The kit only renders the control and forwards what the
 * host reports.
 */
export interface SwitchControlProps {
  readonly id?: string
  readonly active: DesktopValue<boolean>
  readonly sensitive?: DesktopValue<boolean>
  readonly class?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggled?: (value: boolean) => void
}

export function SwitchControl(props: SwitchControlProps): DesktopSwitchNode {
  const inert = props.inert === true
  return switchNode(
    {
      class: desktopClass(
        "settings-switch",
        props.class,
        inert ? "is-inert" : null,
      ),
      active: props.active,
      visible: props.visible,
      sensitive: inert ? false : props.sensitive,
      onToggled:
        inert || props.onToggled === undefined
          ? undefined
          : (value) => props.onToggled?.(value),
    },
    props.id ?? "switch",
  )
}

function muteButton(
  id: string,
  source: DesktopValue<IconSource | null>,
  pixelSize: number,
  tooltip: string,
  inert: boolean,
  onToggleMute?: () => void,
): DesktopNode {
  return button(
    {
      class: desktopClass("settings-slider-glyph", inert ? "is-inert" : null),
      tooltipText: tooltip,
      canFocus: false,
      sensitive: !inert,
      onClicked:
        inert || onToggleMute === undefined ? undefined : () => onToggleMute?.(),
    },
    [
      image(
        {
          class: "settings-slider-icon",
          pixelSize,
          source,
        },
        `${id}:icon`,
      ),
    ],
    `${id}:mute`,
  )
}

function levelSlider(
  id: string,
  value: DesktopValue<number>,
  inert: boolean,
  onChange?: (value: number) => void,
  min = 0,
  max = 100,
  step = 1,
): DesktopNode {
  return slider(
    {
      class: desktopClass("settings-level-slider", inert ? "is-inert" : null),
      min,
      max,
      step,
      value,
      hexpand: true,
      drawValue: false,
      sensitive: !inert,
      onChange: inert || onChange === undefined ? undefined : onChange,
    },
    `${id}:slider`,
  )
}

// --- descriptor rendering: the one path both apps share ---

/**
 * Resolve a slot's art. The bar backs this with `resolveIcon`; the workbench
 * backs it with its staged/show bytes. The component layer never knows which.
 */
export type DesktopIconResolver = (
  group: string,
  surface: IconSurface,
  stateKey: string,
) => IconSource | null

/** Live-only intents. In inert mode every handler is dropped. */
export interface DesktopRenderHandlers {
  readonly activate?: (id: string) => void
  readonly workspace?: (workspace: number) => void
  readonly toggleMute?: (id: string) => void
  readonly setVolume?: (id: string, value: number) => void
  readonly openPanel?: () => void
}

export interface DesktopRenderOptions {
  readonly icons: DesktopIconResolver
  /** Inspection-only rendering: no input, dimmed. */
  readonly inert?: boolean
  readonly handlers?: DesktopRenderHandlers
}

export interface DesktopRender {
  readonly bar: DesktopCenterBoxNode
  readonly panel: DesktopBoxNode
  readonly metrics: DesktopMetrics
}

/**
 * Render a whole descriptor through the components. This is the function the
 * workbench calls with a fixture descriptor and `inert: true`; it is also the
 * composition the bar uses with live icons/handlers. No widget markup lives
 * outside this module.
 */
export function renderDesktopBar(
  descriptor: DesktopBarDescriptor,
  options: DesktopRenderOptions,
): DesktopRender {
  const metrics = desktopMetrics(descriptor)
  const state = descriptor.state ?? {}
  const inert = options.inert === true
  const handlers = options.handlers

  const slotSource = (item: {
    readonly group: string
    readonly surface: IconSurface
    readonly stateKey: string
  }): IconSource | null => options.icons(item.group, item.surface, item.stateKey)

  const activate = (id: string): (() => void) | undefined =>
    inert || handlers?.activate === undefined
      ? undefined
      : () => handlers.activate?.(id)

  function renderBarItem(item: DesktopBarItem): DesktopNode | null {
    if (!isDesktopItemVisible(item, state)) return null

    switch (item.kind) {
      case "workspaces":
        return WorkspaceIndicator({
          id: item.id,
          count: item.count,
          active: item.active,
          inert,
          onActivate:
            inert || handlers?.workspace === undefined
              ? undefined
              : (workspace) => handlers.workspace?.(workspace),
        })

      case "clock":
        return Clock({
          id: item.id,
          date: item.date,
          time: item.time,
          inert,
        })

      case "icon":
        return IconSlot({
          id: item.id,
          source: slotSource(item),
          pixelSize: item.iconSize ?? metrics.barIcon,
          label: item.label,
          tooltip: item.tooltip,
          active: item.active,
          inert,
          onActivate: activate(item.id),
        })

      case "audio":
        if (item.showSlider === true) {
          return AudioWidget({
            id: item.id,
            icon: slotSource(item),
            value: item.value,
            muted: item.muted,
            iconSize: item.iconSize ?? metrics.barIcon,
            tooltip: item.tooltip,
            inert,
            onToggleMute:
              inert || handlers?.toggleMute === undefined
                ? undefined
                : () => handlers.toggleMute?.(item.id),
            onChange:
              inert || handlers?.setVolume === undefined
                ? undefined
                : (value) => handlers.setVolume?.(item.id, value),
          })
        }
        return IconSlot({
          id: item.id,
          source: slotSource(item),
          pixelSize: item.iconSize ?? metrics.barIcon,
          label: item.label,
          tooltip: item.tooltip,
          active: item.active,
          class: item.muted ? "audio-muted" : "audio-widget",
          inert,
          onActivate: activate(item.id),
        })

      case "panel-opener":
        return PanelOpener({
          id: item.id,
          source: slotSource(item),
          pixelSize: metrics.barIcon,
          tooltip: item.tooltip,
          active: item.active,
          inert,
          onActivate:
            inert
              ? undefined
              : handlers?.openPanel !== undefined
                ? () => handlers.openPanel?.()
                : activate(item.id),
        })
    }
  }

  const section = (section: "start" | "center" | "end"): DesktopNode[] =>
    descriptor.sections[section].flatMap((item) => {
      const rendered = renderBarItem(item)
      return rendered === null ? [] : [rendered]
    })

  const panelRows = descriptor.panel.rows.flatMap((row) => {
    if (!isDesktopItemVisible(row, state)) return []
    if (row.kind === "audio") {
      return [
        AudioRow({
          id: row.id,
          title: row.title,
          subtitle: row.subtitle,
          icon: slotSource(row),
          value: row.value,
          muted: row.muted,
          iconSize: row.iconSize ?? metrics.panelIcon,
          rowHeight: metrics.panelRowHeight,
          tooltip: row.tooltip,
          inert,
          onActivate: activate(row.id),
          onToggleMute:
            inert || handlers?.toggleMute === undefined
              ? undefined
              : () => handlers.toggleMute?.(row.id),
          onChange:
            inert || handlers?.setVolume === undefined
              ? undefined
              : (value) => handlers.setVolume?.(row.id, value),
        }),
      ]
    }
    return [
      PanelRow({
        id: row.id,
        icon: slotSource(row),
        title: row.title,
        subtitle: row.subtitle,
        iconSize: row.iconSize ?? metrics.panelIcon,
        rowHeight: metrics.panelRowHeight,
        chevron: row.chevron,
        active: row.active,
        tooltip: row.tooltip,
        inert,
        onActivate: activate(row.id),
      }),
    ]
  })

  const panelVisible = isDesktopItemVisible(descriptor.panel, state)

  return {
    metrics,
    bar: BarShell({
      start: section("start"),
      center: section("center"),
      end: section("end"),
      height: metrics.barHeight,
      endSpacing: 8,
      inert,
    }),
    panel: PanelShell({
      id: descriptor.panel.id,
      title: descriptor.panel.title,
      rows: panelRows,
      width: metrics.panelWidth,
      visible: panelVisible,
      inert,
    }),
  }
}

/** Narrowing helpers for consumers that want the descriptor subtype names. */
