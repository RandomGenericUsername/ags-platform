/**
 * Panel controls (REQ-151).
 *
 * Slider, switch row, segmented control, action button, path chip and the
 * power icon toggle. Every control is a pure `DesktopNode` tree; the slider
 * routes through `LevelControl` in `../views.ts` (ONE slider implementation,
 * shared with the bar's volume widget and audio row).
 */

import type { IconSource } from "../../../ports/icon-source.ts"
import {
  desktopBox,
  desktopButton,
  desktopClass,
  desktopImage,
  desktopLabel,
  LevelControl,
  SwitchControl,
  type DesktopBoxNode,
  type DesktopButtonNode,
  type DesktopNode,
  type DesktopValue,
} from "../views.ts"

/** A captioned or bare level slider (the Display/Sound card body). */
export interface SliderControlProps {
  readonly id?: string
  readonly icon: DesktopValue<IconSource | null>
  readonly value: DesktopValue<number>
  readonly min?: number
  readonly max?: number
  readonly step?: number
  readonly muted?: DesktopValue<boolean>
  readonly iconSize?: number
  readonly label?: string
  readonly tooltip?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggleMute?: () => void
  readonly onChange?: (value: number) => void
}

export function SliderControl(props: SliderControlProps): DesktopBoxNode {
  return LevelControl({
    id: props.id ?? "slider",
    icon: props.icon,
    value: props.value,
    min: props.min,
    max: props.max,
    step: props.step,
    muted: props.muted,
    iconSize: props.iconSize ?? 16,
    label: props.label,
    tooltip: props.tooltip,
    inert: props.inert,
    visible: props.visible,
    onToggleMute: props.onToggleMute,
    onChange: props.onChange,
  })
}

/**
 * A switch row: label (+ optional sub) with the backend switch trailing.
 * `variant` picks the bar's real row: `stc` (settings speed-test), `settings`
 * (audio settings popover) or `header` (a bare switch meant for a header).
 */
export interface SwitchRowProps {
  readonly id?: string
  readonly label: string
  readonly subtitle?: string
  readonly value: boolean
  readonly variant?: "stc" | "settings" | "header"
  readonly icon?: DesktopValue<IconSource | null>
  readonly disabled?: boolean
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggled?: (value: boolean) => void
}

export function SwitchRow(props: SwitchRowProps): DesktopNode {
  const inert = props.inert === true
  const id = props.id ?? "switch-row"
  const variant = props.variant ?? "stc"

  const control = SwitchControl({
    id: `${id}:switch`,
    active: props.value,
    sensitive: props.disabled === true ? false : true,
    inert,
    onToggled: props.onToggled,
  })

  if (variant === "header") return control

  const text = desktopBox(
    {
      orientation: "vertical",
      spacing: variant === "settings" ? 3 : 2,
      hexpand: true,
    },
    [
      desktopLabel(
        {
          class:
            variant === "settings" ? "audio-settings-name" : "settings-stc-label",
          label: props.label,
          xalign: 0,
          hexpand: true,
        },
        `${id}:label`,
      ),
      ...(props.subtitle === undefined
        ? []
        : [
            desktopLabel(
              {
                class:
                  variant === "settings"
                    ? "audio-settings-help"
                    : "settings-stc-hint",
                label: props.subtitle,
                xalign: 0,
                hexpand: true,
              },
              `${id}:subtitle`,
            ),
          ]),
    ],
    `${id}:text`,
  )

  const leading: DesktopNode[] =
    props.icon === undefined
      ? []
      : [
          desktopImage(
            { class: "settings-slider-icon", pixelSize: 16, source: props.icon },
            `${id}:icon`,
          ),
        ]

  return desktopBox(
    {
      class: desktopClass(
        variant === "settings" ? "audio-settings-row" : "settings-stc-row",
        inert ? "is-inert" : null,
      ),
      spacing: variant === "settings" ? 16 : 8,
      visible: props.visible,
    },
    [...leading, text, control],
    id,
  )
}

/** One segmented option list: settings chips, the battery variant rail. */
export interface SegmentedControlProps {
  readonly id?: string
  readonly variant?: "chip" | "variant"
  readonly label?: string
  readonly options: readonly {
    readonly id: string
    readonly label: string
    readonly active?: boolean
  }[]
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onSelect?: (optionId: string) => void
}

export function SegmentedControl(props: SegmentedControlProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "segmented"
  const variant = props.variant ?? "chip"
  const activeClass = variant === "variant" ? "sel" : "active"

  const buttons: DesktopNode[] = props.options.map((option) =>
    desktopButton(
      {
        class: desktopClass(
          variant === "variant" ? "battery-variant-opt" : "settings-chip",
          option.active === true ? activeClass : null,
          inert ? "is-inert" : null,
        ),
        canFocus: false,
        sensitive: !inert,
        onClicked:
          inert || props.onSelect === undefined
            ? undefined
            : () => props.onSelect?.(option.id),
      },
      [
        desktopLabel(
          { label: option.label, xalign: variant === "variant" ? 0.5 : undefined },
          `${id}:${option.id}:label`,
        ),
      ],
      `${id}:${option.id}`,
    ),
  )

  return desktopBox(
    {
      class: desktopClass(
        variant === "variant" ? "battery-variant" : "settings-chip-row",
        inert ? "is-inert" : null,
      ),
      spacing: 6,
      visible: props.visible,
    },
    [
      ...(props.label === undefined
        ? []
        : [
            desktopLabel(
              {
                class: "settings-section-label",
                label: props.label,
                xalign: 0,
              },
              `${id}:label`,
            ),
          ]),
      ...buttons,
    ],
    id,
  )
}

/** An action button: primary (`join`), ghost (`cancel`) or a mini tile. */
export interface ActionButtonProps {
  readonly id?: string
  readonly label: string
  readonly subtitle?: string
  readonly style?: "primary" | "ghost" | "mini"
  readonly disabled?: boolean
  readonly icon?: DesktopValue<IconSource | null>
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onActivate?: () => void
}

export function ActionButton(props: ActionButtonProps): DesktopButtonNode {
  const inert = props.inert === true
  const id = props.id ?? "action"
  const style = props.style ?? "primary"
  const classNames: ReadonlyArray<string> =
    style === "mini"
      ? ["settings-mini"]
      : style === "ghost"
        ? ["settings-btn", "cancel"]
        : ["settings-btn", "join"]
  const disabled = inert || props.disabled === true

  const children: DesktopNode[] =
    style === "mini"
      ? [
          desktopBox(
            { spacing: 9 },
            [
              desktopImage(
                { class: "settings-mini-icon", pixelSize: 28, source: props.icon ?? null },
                `${id}:icon`,
              ),
              desktopLabel(
                { class: "settings-mini-title", label: props.label },
                `${id}:label`,
              ),
            ],
            `${id}:content`,
          ),
        ]
      : [
          ...(props.icon === undefined
            ? []
            : [
                desktopImage(
                  { pixelSize: 16, source: props.icon },
                  `${id}:icon`,
                ),
              ]),
          desktopLabel({ label: props.label }, `${id}:label`),
        ]

  return desktopButton(
    {
      class: desktopClass(...classNames, inert ? "is-inert" : null),
      visible: props.visible,
      canFocus: !disabled,
      sensitive: !disabled,
      onClicked:
        disabled || props.onActivate === undefined
          ? undefined
          : () => props.onActivate?.(),
    },
    children,
    id,
  )
}

/** One filesystem path, with an optional note. */
export interface PathChipProps {
  readonly id?: string
  readonly path: string
  readonly note?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
}

export function PathChip(props: PathChipProps): DesktopBoxNode {
  const id = props.id ?? "path-chip"
  return desktopBox(
    {
      class: desktopClass(
        "desktop-path-chip",
        props.inert === true ? "is-inert" : null,
      ),
      spacing: 6,
      visible: props.visible,
    },
    [
      desktopLabel(
        { class: "desktop-path-chip-glyph", label: "\u25F4" },
        `${id}:glyph`,
      ),
      desktopLabel(
        { class: "desktop-path-chip-text", label: props.path, xalign: 0, hexpand: true },
        `${id}:path`,
      ),
      ...(props.note === undefined
        ? []
        : [
            desktopLabel(
              { class: "desktop-path-chip-note", label: props.note },
              `${id}:note`,
            ),
          ]),
    ],
    id,
  )
}

/**
 * The power glyph that IS the switch: `(group, surface, stateKey)` for on and
 * `offStateKey` for off. Both sources are supplied by the renderer, so the
 * component never resolves art itself.
 */
export interface IconToggleProps {
  readonly id?: string
  readonly iconOn: DesktopValue<IconSource | null>
  readonly iconOff: DesktopValue<IconSource | null>
  readonly value: boolean
  readonly iconSize?: number
  readonly tooltip?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggle?: () => void
}

export function IconToggle(props: IconToggleProps): DesktopButtonNode {
  const inert = props.inert === true
  const id = props.id ?? "icon-toggle"
  return desktopButton(
    {
      class: desktopClass(
        "settings-icon-toggle",
        props.value ? "on" : "off",
        inert ? "is-inert" : null,
      ),
      tooltipText: props.tooltip,
      canFocus: false,
      visible: props.visible,
      sensitive: !inert,
      onClicked:
        inert || props.onToggle === undefined
          ? undefined
          : () => props.onToggle?.(),
    },
    [
      desktopImage(
        {
          class: "settings-toggle-glyph",
          pixelSize: props.iconSize ?? 28,
          source: props.value ? props.iconOn : props.iconOff,
        },
        `${id}:glyph`,
      ),
    ],
    id,
  )
}
