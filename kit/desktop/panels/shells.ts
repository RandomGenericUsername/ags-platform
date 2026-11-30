/**
 * Panel shells (REQ-151).
 *
 * The frame, header and section chrome every bar panel/popup shares. These are
 * RENDERLESS components: each returns a typed `DesktopNode` tree, built from
 * the same primitives as `../views.ts`, so the panel layer stays pure (no
 * `ags`, no `gi://`) and the workbench can render it on a stock runner.
 *
 * Markup is the bar's: `.settings-surface`/`.settings-card`/`.settings-tile`,
 * `.wifi-head`/`.bt-head`, `.settings-nav-header`, `.settings-section-label`,
 * `.settings-divider`, `.settings-chevron-row`. `../style.css` carries those
 * declarations; the bar already ships them.
 */

import type { IconSource } from "../../../ports/icon-source.ts"
import type {
  DesktopPanelFamily,
  DesktopPanelSectionKind,
} from "../descriptor.ts"
import {
  desktopBox,
  desktopButton,
  desktopClass,
  desktopImage,
  desktopLabel,
  desktopScroll,
  type DesktopBoxNode,
  type DesktopNode,
  type DesktopValue,
  type DesktopScrollPolicy,
} from "../views.ts"

const BACK_GLYPH = "\u2039"
const CHEVRON = "\u203A"

/** The panel body frame. `class` comes from the descriptor (e.g. `wifi-panel`). */
export interface PanelFrameProps {
  readonly id?: string
  readonly class?: string
  readonly width?: number
  readonly visible?: DesktopValue<boolean>
  readonly inert?: boolean
  readonly header?: DesktopNode
  /** Body sections, in descriptor order. */
  readonly sections: readonly DesktopNode[]
  /** Pinned footer rows (outside the scroll). */
  readonly footer?: readonly DesktopNode[]
  /** Wrap the sections in the panel's scroller (popups do; cards do not). */
  readonly scroll?: boolean
  readonly scrollClass?: string
  readonly maxContentHeight?: number
  readonly height?: number
}

export function PanelFrame(props: PanelFrameProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "panel"
  const sections = desktopBox(
    { orientation: "vertical", spacing: 8 },
    props.sections,
    `${id}:body`,
  )

  const body =
    props.scroll === true
      ? desktopScroll(
          {
            class: desktopClass(props.scrollClass ?? "panel-scroll"),
            vscrollbar: "automatic" as DesktopScrollPolicy,
            hscrollbar: "never" as DesktopScrollPolicy,
            maxContentHeight: props.maxContentHeight,
            heightRequest: props.height,
            propagateNaturalHeight: true,
            propagateNaturalWidth: false,
          },
          sections,
          `${id}:scroll`,
        )
      : sections

  return desktopBox(
    {
      class: desktopClass(
        "panel-frame",
        props.class,
        inert ? "is-inert" : null,
      ),
      orientation: "vertical",
      spacing: 0,
      widthRequest: props.width,
      visible: props.visible,
    },
    [props.header, body, ...(props.footer ?? [])].filter(
      (node): node is DesktopNode => node !== undefined,
    ),
    id,
  )
}

/**
 * The panel header, in the family's real markup.
 *
 * `settings`/`battery` use the pinned nav header (back + title + trailing).
 * `wifi`/`bluetooth` use the popup head (glyph + title/sub + actions). The
 * audio/tray panels have no header bar (their hero is a section), so they are
 * not expected here and fall back to the nav header.
 */
export interface PanelHeaderProps {
  readonly id?: string
  readonly family: DesktopPanelFamily
  readonly title: string
  readonly subtitle?: string
  /** Right-aligned value (the battery reading). */
  readonly reading?: string
  readonly back?: boolean
  readonly icon?: DesktopValue<IconSource | null>
  readonly iconSize?: number
  /** Trailing control node (a switch or a gear button). */
  readonly control?: DesktopNode
  /** Additional trailing controls, in order. */
  readonly controls?: readonly DesktopNode[]
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onBack?: () => void
}

export function PanelHeader(props: PanelHeaderProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "panel-header"
  const trailingControls = [
    ...(props.control === undefined ? [] : [props.control]),
    ...(props.controls ?? []),
  ]

  if (props.family === "wifi" || props.family === "bluetooth") {
    const prefix = props.family === "wifi" ? "wifi" : "bt"
    const stateClass =
      props.icon === undefined
        ? null
        : `${prefix}-head-glyph`
    const children: DesktopNode[] = [
      ...(props.icon === undefined
        ? []
        : [
            desktopBox(
              {
                class: desktopClass(stateClass),
                valign: "center",
              },
              [
                desktopImage(
                  {
                    class: `${prefix}-head-glyph-image`,
                    pixelSize: props.iconSize ?? (prefix === "wifi" ? 19 : 20),
                    source: props.icon,
                  },
                  `${id}:glyph`,
                ),
              ],
              `${id}:glyph-box`,
            ),
          ]),
      desktopBox(
        { class: `${prefix}-head-text`, orientation: "vertical", hexpand: true },
        [
          desktopLabel(
            { class: `${prefix}-head-title`, label: props.title, xalign: 0 },
            `${id}:title`,
          ),
          ...(props.subtitle === undefined
            ? []
            : [
                desktopLabel(
                  {
                    class: `${prefix}-head-sub`,
                    label: props.subtitle,
                    xalign: 0,
                  },
                  `${id}:subtitle`,
                ),
              ]),
        ],
        `${id}:text`,
      ),
    ]

    return desktopBox(
      {
        class: desktopClass(`${prefix}-head`, inert ? "is-inert" : null),
        spacing: 10,
        visible: props.visible,
      },
      [
        desktopBox(
          { class: `${prefix}-head-id`, spacing: 10, hexpand: true },
          children,
          `${id}:id`,
        ),
        ...(trailingControls.length === 0
          ? []
          : [
              desktopBox(
                {
                  class: `${prefix}-head-actions`,
                  spacing: 2,
                  valign: "center",
                },
                trailingControls,
                `${id}:actions`,
              ),
            ]),
      ],
      id,
    )
  }

  // settings / battery / audio / tray: the pinned nav header.
  const leading: DesktopNode[] = []
  if (props.back === true) {
    leading.push(
      desktopButton(
        {
          class: desktopClass("settings-back", inert ? "is-inert" : null),
          canFocus: false,
          sensitive: !inert,
          onClicked:
            inert || props.onBack === undefined
              ? undefined
              : () => props.onBack?.(),
        },
        [
          desktopLabel(
            { class: "settings-back-glyph", label: BACK_GLYPH },
            `${id}:back-glyph`,
          ),
        ],
        `${id}:back`,
      ),
    )
  }
  if (props.icon !== undefined) {
    leading.push(
      desktopImage(
        {
          class:
            props.family === "battery"
              ? "battery-header-icon"
              : "settings-header-icon",
          pixelSize: props.iconSize ?? 18,
          source: props.icon,
        },
        `${id}:icon`,
      ),
    )
  }

  const trailing: DesktopNode[] = []
  if (props.reading !== undefined) {
    trailing.push(
      desktopLabel(
        { class: "battery-header-pct", label: props.reading, xalign: 1 },
        `${id}:reading`,
      ),
    )
  }
  trailing.push(...trailingControls)

  return desktopBox(
    {
      class: desktopClass(
        "settings-nav-header",
        inert ? "is-inert" : null,
      ),
      spacing: 9,
      visible: props.visible,
    },
    [
      ...leading,
      desktopLabel(
        {
          class: "settings-nav-title",
          label: props.title,
          xalign: 0,
          hexpand: true,
        },
        `${id}:title`,
      ),
      ...trailing,
    ],
    id,
  )
}

/** One section: a card, a capability tile, a list, a plain group, a disclosure. */
export interface PanelSectionProps {
  readonly id?: string
  readonly kind: DesktopPanelSectionKind
  readonly title?: string
  readonly subtitle?: string
  readonly class?: string
  readonly elements: readonly DesktopNode[]
  readonly expanded?: boolean
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onToggle?: () => void
}

export function PanelSection(props: PanelSectionProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "section"

  switch (props.kind) {
    case "card":
      return desktopBox(
        {
          class: desktopClass(
            "settings-card",
            props.class,
            inert ? "is-inert" : null,
          ),
          orientation: "vertical",
          spacing: 8,
          visible: props.visible,
        },
        [
          ...(props.title === undefined
            ? []
            : [
                desktopLabel(
                  {
                    class: "settings-card-title",
                    label: props.title,
                    xalign: 0,
                  },
                  `${id}:title`,
                ),
              ]),
          ...props.elements,
        ],
        id,
      )

    case "tile":
      return CapabilityTile({
        id,
        title: props.title ?? "",
        subtitle: props.subtitle,
        elements: props.elements,
        inert,
        visible: props.visible,
        onActivate: props.onToggle,
      })

    case "list":
      return desktopBox(
        {
          class: desktopClass(
            "settings-net-list",
            props.class,
            inert ? "is-inert" : null,
          ),
          orientation: "vertical",
          spacing: 4,
          visible: props.visible,
        },
        [
          ...(props.title === undefined
            ? []
            : [
                desktopLabel(
                  {
                    class: "settings-section-label",
                    label: props.title,
                    xalign: 0,
                  },
                  `${id}:title`,
                ),
              ]),
          ...props.elements,
        ],
        id,
      )

    case "disclosure": {
      const expanded = props.expanded === true
      const header = desktopButton(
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
            {
              class: "settings-chevron-label",
              label: `${props.title ?? ""} ${expanded ? "\u25BE" : "\u25B8"}`,
              xalign: 0,
            },
            `${id}:toggle`,
          ),
        ],
        `${id}:toggle-row`,
      )
      return desktopBox(
        { orientation: "vertical", spacing: 4, visible: props.visible },
        [
          header,
          desktopBox(
            {
              class: desktopClass(
                "settings-other-networks",
                props.class,
                inert ? "is-inert" : null,
              ),
              orientation: "vertical",
              spacing: 4,
              visible: expanded,
            },
            props.elements,
            `${id}:body`,
          ),
        ],
        id,
      )
    }

    case "plain":
    default:
      return desktopBox(
        {
          class: desktopClass(
            props.class,
            inert ? "is-inert" : null,
          ),
          orientation: "vertical",
          spacing: 8,
          visible: props.visible,
        },
        props.elements,
        id,
      )
  }
}

/**
 * The capability tile: a leading power toggle, title/sub and a chevron that
 * opens the list. The bar's tile is a gesture-over-box; the kit has no gesture
 * node, so the text+chevron is its own chrome-less button. Same classes, same
 * hit regions (icon = toggle, rest = open), no nested buttons.
 */
export interface CapabilityTileProps {
  readonly id?: string
  readonly title: string
  readonly subtitle?: string
  readonly elements: readonly DesktopNode[]
  readonly inert?: boolean
  readonly visible?: DesktopValue<boolean>
  readonly onActivate?: () => void
}

export function CapabilityTile(props: CapabilityTileProps): DesktopBoxNode {
  const inert = props.inert === true
  const id = props.id ?? "tile"
  return desktopBox(
    {
      class: desktopClass("settings-tile", inert ? "is-inert" : null),
      spacing: 10,
      visible: props.visible,
    },
    [
      ...props.elements,
      desktopButton(
        {
          class: desktopClass(
            "settings-tile-body",
            inert ? "is-inert" : null,
          ),
          canFocus: !inert,
          sensitive: !inert,
          onClicked:
            inert || props.onActivate === undefined
              ? undefined
              : () => props.onActivate?.(),
        },
        [
          desktopBox(
            { spacing: 6, hexpand: true },
            [
              desktopBox(
                { orientation: "vertical", valign: "center", hexpand: true },
                [
                  desktopLabel(
                    {
                      class: "settings-tile-title",
                      label: props.title,
                      xalign: 0,
                    },
                    `${id}:title`,
                  ),
                  ...(props.subtitle === undefined
                    ? []
                    : [
                        desktopLabel(
                          {
                            class: "settings-tile-sub",
                            label: props.subtitle,
                            xalign: 0,
                          },
                          `${id}:subtitle`,
                        ),
                      ]),
                ],
                `${id}:text`,
              ),
              desktopLabel(
                { class: "settings-chevron", label: CHEVRON, valign: "center" },
                `${id}:chevron`,
              ),
            ],
            `${id}:row`,
          ),
        ],
        `${id}:open`,
      ),
    ],
    id,
  )
}
