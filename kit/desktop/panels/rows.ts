/**
 * Panel rows (REQ-151).
 *
 * The non-control rows a panel section is made of: section labels, dividers,
 * key/value spec rows, empty states, heroes, disclosure headers and the pinned
 * footer row. Pure `DesktopNode` trees, the bar's class names.
 *
 * The ordinary 44px list row is NOT re-implemented here — `PanelRow` in
 * `../views.ts` is still the one row shell (label/sub/chevron/icon slot), and
 * the panel renderer calls it.
 */

import type { IconSource } from "../../../ports/icon-source.ts"
import {
  desktopBox,
  desktopButton,
  desktopClass,
  desktopImage,
  desktopLabel,
  type DesktopBoxNode,
  type DesktopButtonNode,
  type DesktopNode,
  type DesktopValue,
} from "../views.ts"

const CHEVRON = "\u203A"

/** A section label, optionally with a trailing count. */
export interface SectionHeaderProps {
  readonly id?: string
  readonly title: string
  readonly count?: string
  readonly class?: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
}

export function SectionHeader(props: SectionHeaderProps): DesktopBoxNode {
  return desktopBox(
    {
      class: desktopClass(
        "settings-section-label",
        props.class,
        props.inert === true ? "is-inert" : null,
      ),
      spacing: 8,
      visible: props.visible,
    },
    [
      desktopLabel(
        { class: "settings-section-label-text", label: props.title, xalign: 0 },
        `${props.id ?? "section-header"}:title`,
      ),
      ...(props.count === undefined
        ? []
        : [
            desktopLabel(
              { class: "settings-section-count", label: props.count, xalign: 0 },
              `${props.id ?? "section-header"}:count`,
            ),
          ]),
    ],
    props.id ?? "section-header",
  )
}

/** The horizontal rule between panel groups. */
export interface DividerProps {
  readonly id?: string
  readonly visible?: DesktopValue<boolean>
}

export function Divider(props: DividerProps): DesktopBoxNode {
  return desktopBox(
    { class: "settings-divider", visible: props.visible },
    [],
    props.id ?? "divider",
  )
}

/** A key/value spec row: IP / iface, MAC, adapter, speed figures. */
export interface DetailRowProps {
  readonly id?: string
  readonly label: string
  readonly value: string
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
}

export function DetailRow(props: DetailRowProps): DesktopBoxNode {
  return desktopBox(
    {
      class: desktopClass(
        "settings-detail-row",
        props.inert === true ? "is-inert" : null,
      ),
      spacing: 8,
      visible: props.visible,
    },
    [
      desktopLabel(
        { class: "settings-detail", label: props.label, xalign: 0 },
        `${props.id ?? "detail"}:label`,
      ),
      desktopLabel(
        {
          class: "settings-detail",
          label: props.value,
          xalign: 1,
          hexpand: true,
        },
        `${props.id ?? "detail"}:value`,
      ),
    ],
    props.id ?? "detail",
  )
}

/** An empty/off state: glyph, title, copy and an optional action. */
export interface EmptyStateProps {
  readonly id?: string
  readonly variant?: "settings" | "wifi"
  readonly title: string
  readonly body?: string
  readonly actionLabel?: string
  readonly icon?: DesktopValue<IconSource | null>
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onActivate?: () => void
}

export function EmptyState(props: EmptyStateProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "empty"
  const wifi = props.variant === "wifi"
  const children: DesktopNode[] = []

  if (props.icon !== undefined) {
    children.push(
      desktopBox(
        {
          class: wifi ? "wifi-empty-glyph" : "settings-empty-glyph",
          halign: "center",
        },
        [
          desktopImage(
            { pixelSize: 22, source: props.icon },
            `${id}:glyph`,
          ),
        ],
        `${id}:glyph-box`,
      ),
    )
  }
  children.push(
    desktopLabel(
      {
        class: wifi ? "wifi-empty-title" : "settings-empty",
        label: props.title,
        xalign: wifi ? undefined : 0,
        halign: wifi ? "center" : undefined,
      },
      `${id}:title`,
    ),
  )
  if (props.body !== undefined) {
    children.push(
      desktopLabel(
        {
          class: wifi ? "wifi-empty-copy" : "settings-message",
          label: props.body,
          xalign: 0,
        },
        `${id}:body`,
      ),
    )
  }
  if (props.actionLabel !== undefined) {
    children.push(
      desktopButton(
        {
          class: desktopClass(
            wifi ? "wifi-empty-action" : "settings-btn",
            inert ? "is-inert" : null,
          ),
          halign: "center",
          canFocus: !inert,
          sensitive: !inert,
          onClicked:
            inert || props.onActivate === undefined
              ? undefined
              : () => props.onActivate?.(),
        },
        [
          desktopLabel(
            { label: props.actionLabel },
            `${id}:action-label`,
          ),
        ],
        `${id}:action`,
      ),
    )
  }

  return desktopBox(
    {
      class: desktopClass(
        wifi ? "wifi-empty-state" : "settings-empty-state",
        inert ? "is-inert" : null,
      ),
      orientation: "vertical",
      spacing: wifi ? 8 : 6,
      visible: props.visible,
    },
    children,
    id,
  )
}

/** A large primary reading plus its secondary line (battery hero, audio level). */
export interface HeroProps {
  readonly id?: string
  readonly variant?: "battery" | "audio"
  readonly primary: string
  readonly secondary?: string
  readonly visible?: DesktopValue<boolean>
  readonly inert?: boolean
}

export function Hero(props: HeroProps): DesktopBoxNode {
  const id = props.id ?? "hero"
  const audio = props.variant === "audio"
  return desktopBox(
    {
      class: desktopClass(
        audio ? "audio-big-value" : "battery-hero",
        props.inert === true ? "is-inert" : null,
      ),
      orientation: "vertical",
      spacing: 0,
      visible: props.visible,
    },
    [
      desktopLabel(
        {
          class: audio ? "audio-big-number" : "battery-hero-primary",
          label: props.primary,
          xalign: 0,
        },
        `${id}:primary`,
      ),
      ...(props.secondary === undefined
        ? []
        : [
            desktopLabel(
              {
                class: audio ? "audio-big-unit" : "battery-hero-sub",
                label: props.secondary,
                xalign: 0,
              },
              `${id}:secondary`,
            ),
          ]),
    ],
    id,
  )
}

/** The pinned footer row that deep-links out to the owning app. */
export interface FooterRowProps {
  readonly id?: string
  readonly title: string
  readonly note?: string
  readonly hint?: string
  readonly icon: DesktopValue<IconSource | null>
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onActivate?: () => void
}

export function FooterRow(props: FooterRowProps): DesktopButtonNode {
  const inert = props.inert === true
  const id = props.id ?? "footer-row"
  return desktopButton(
    {
      class: desktopClass(
        "settings-wifi-settings-row",
        inert ? "is-inert" : null,
      ),
      visible: props.visible,
      canFocus: !inert,
      sensitive: !inert,
      onClicked:
        inert || props.onActivate === undefined
          ? undefined
          : () => props.onActivate?.(),
    },
    [
      desktopBox(
        { class: "settings-wifi-settings-icon", valign: "center" },
        [desktopImage({ pixelSize: 16, source: props.icon }, `${id}:icon`)],
        `${id}:icon-box`,
      ),
      desktopBox(
        { orientation: "vertical", spacing: 1, hexpand: true, valign: "center" },
        [
          desktopLabel(
            {
              class: "settings-wifi-settings-label",
              label: props.title,
              xalign: 0,
            },
            `${id}:title`,
          ),
          ...(props.note === undefined
            ? []
            : [
                desktopLabel(
                  {
                    class: "settings-wifi-settings-note",
                    label: props.note,
                    xalign: 0,
                  },
                  `${id}:note`,
                ),
              ]),
        ],
        `${id}:text`,
      ),
      desktopLabel(
        {
          class: "settings-wifi-settings-arrow",
          label: props.hint ?? CHEVRON,
          xalign: 1,
        },
        `${id}:hint`,
      ),
    ],
    id,
  )
}

/** An inline collapsible group (the "Other Networks" / "Input" pattern). */
export interface DisclosureRowProps {
  readonly id?: string
  readonly title: string
  readonly count?: string
  readonly expanded: boolean
  readonly elements: readonly DesktopNode[]
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggle?: () => void
}

export function DisclosureRow(props: DisclosureRowProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "disclosure"
  const label = `${props.title}${
    props.count === undefined ? "" : ` (${props.count})`
  } ${props.expanded ? "\u25BE" : "\u25B8"}`
  return desktopBox(
    { orientation: "vertical", spacing: 4, visible: props.visible },
    [
      desktopButton(
        {
          class: desktopClass(
            "settings-chevron-row",
            inert ? "is-inert" : null,
          ),
          canFocus: false,
          sensitive: !inert,
          onClicked:
            inert || props.onToggle === undefined
              ? undefined
              : () => props.onToggle?.(),
        },
        [
          desktopLabel(
            { class: "settings-chevron-label", label, xalign: 0 },
            `${id}:toggle`,
          ),
        ],
        `${id}:toggle-row`,
      ),
      desktopBox(
        {
          class: desktopClass(
            "settings-other-networks",
            inert ? "is-inert" : null,
          ),
          orientation: "vertical",
          spacing: 4,
          visible: props.expanded,
        },
        props.elements,
        `${id}:body`,
      ),
    ],
    id,
  )
}
