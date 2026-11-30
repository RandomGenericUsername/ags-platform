/**
 * The panel renderer (REQ-151).
 *
 * ONE path from a panel definition to the component tree. The bar calls it with
 * live icon resolution and handlers; the workbench calls it with a fixture and
 * `inert: true`. There is no second panel implementation anywhere.
 *
 * The renderer owns NO policy: a slot address is resolved through the injected
 * resolver, a row's activation is forwarded to the injected handler, and a
 * condition is evaluated against the descriptor's `state`. Nothing here knows
 * what Wi-Fi, Bluetooth or audio are.
 */

import {
  isDesktopItemVisible,
  type DesktopBarDescriptor,
  type DesktopPanelControl,
  type DesktopPanelDefinition,
  type DesktopPanelElement,
  type DesktopPanelFamily,
  type DesktopPanelSection,
  type DesktopState,
} from "../descriptor.ts"
import {
  AudioRow,
  PanelRow,
  type DesktopBoxNode,
  type DesktopIconResolver,
  type DesktopNode,
} from "../views.ts"
import {
  ActionButton,
  IconToggle,
  PathChip,
  SegmentedControl,
  SliderControl,
  SwitchRow,
} from "./controls.ts"
import {
  DetailRow,
  DisclosureRow,
  Divider,
  EmptyState,
  FooterRow,
  Hero,
  SectionHeader,
} from "./rows.ts"
import { PanelFrame, PanelHeader, PanelSection } from "./shells.ts"

/** Live-only intents. In inert mode every handler is dropped. */
export interface DesktopPanelHandlers {
  /** A row, tile, button, footer row or empty-state action was activated. */
  readonly activate?: (id: string) => void
  /** A switch or icon toggle reached a new explicit value. */
  readonly toggle?: (id: string, value: boolean) => void
  /** A slider reached a new value in its own unit. */
  readonly setValue?: (id: string, value: number) => void
  /** One option of a segmented control was chosen. */
  readonly select?: (id: string, optionId: string) => void
  /** The panel header's back affordance. */
  readonly back?: (panelId: string) => void
}

export interface DesktopPanelRenderOptions {
  /** Slot art: `(group, surface, stateKey)` → source. */
  readonly icons: DesktopIconResolver
  readonly inert?: boolean
  readonly handlers?: DesktopPanelHandlers
  /** Overrides `descriptor.state` (the bar can pass a live snapshot). */
  readonly state?: DesktopState
}

export interface DesktopPanelRender {
  readonly id: string
  readonly title: string
  readonly family: DesktopPanelFamily
  readonly role: DesktopPanelDefinition["role"]
  /** The bar control (or in-panel control) that opens this panel. */
  readonly triggerNodeId: string | null
  readonly parent: string | null
  readonly keyboard: boolean
  readonly width: number | null
  readonly node: DesktopBoxNode
}

/**
 * Render one panel. Exported for consumers that mount a single panel; the
 * workbench iterates `renderDesktopPanels`.
 */
export function renderDesktopPanel(
  panel: DesktopPanelDefinition,
  options: DesktopPanelRenderOptions,
): DesktopPanelRender {
  const inert = options.inert === true
  const handlers = options.handlers
  const state = options.state ?? {}

  const slotSource = (slot: {
    readonly group: string
    readonly surface: Parameters<DesktopIconResolver>[1]
    readonly stateKey: string
  }): ReturnType<DesktopIconResolver> =>
    options.icons(slot.group, slot.surface, slot.stateKey)

  const activate = (id: string): (() => void) | undefined =>
    inert || handlers?.activate === undefined
      ? undefined
      : () => handlers.activate?.(id)

  const control = (entry: DesktopPanelControl): DesktopNode | null => {
    if (!isDesktopItemVisible(entry, state)) return null

    switch (entry.kind) {
      case "slider":
        return SliderControl({
          id: entry.id,
          icon: slotSource(entry),
          value: entry.value,
          min: entry.min,
          max: entry.max,
          step: entry.step,
          muted: entry.muted,
          iconSize: entry.iconSize,
          label: entry.label,
          tooltip: entry.tooltip,
          inert,
          onToggleMute: activate(entry.id),
          onChange:
            inert || handlers?.setValue === undefined
              ? undefined
              : (value) => handlers.setValue?.(entry.id, value),
        })

      case "switch":
        return SwitchRow({
          id: entry.id,
          label: entry.label,
          subtitle: entry.subtitle,
          value: entry.value,
          disabled: entry.disabled,
          icon: entry.slot === undefined ? undefined : slotSource(entry.slot),
          inert,
          onToggled:
            inert || handlers?.toggle === undefined
              ? undefined
              : (value) => handlers.toggle?.(entry.id, value),
        })

      case "segmented":
        return SegmentedControl({
          id: entry.id,
          variant: entry.variant,
          label: entry.label,
          options: entry.options,
          inert,
          onSelect:
            inert || handlers?.select === undefined
              ? undefined
              : (optionId) => handlers.select?.(entry.id, optionId),
        })

      case "button":
        return ActionButton({
          id: entry.id,
          label: entry.label,
          subtitle: entry.subtitle,
          style: entry.style,
          disabled: entry.disabled,
          icon: entry.slot === undefined ? undefined : slotSource(entry.slot),
          inert,
          onActivate: activate(entry.id),
        })

      case "path-chip":
        return PathChip({
          id: entry.id,
          path: entry.path,
          note: entry.note,
          inert,
        })

      case "icon-toggle":
        return IconToggle({
          id: entry.id,
          iconOn: slotSource(entry),
          iconOff: options.icons(entry.group, entry.surface, entry.offStateKey),
          value: entry.value,
          iconSize: entry.iconSize,
          tooltip: entry.tooltip,
          inert,
          onToggle:
            inert || handlers?.toggle === undefined
              ? undefined
              : () => handlers.toggle?.(entry.id, !entry.value),
        })
    }
  }

  const element = (entry: DesktopPanelElement): DesktopNode | null => {
    if (!isDesktopItemVisible(entry, state)) return null

    switch (entry.kind) {
      case "row":
        return PanelRow({
          id: entry.id,
          icon: slotSource(entry),
          title: entry.title,
          subtitle: entry.subtitle,
          iconSize: entry.iconSize,
          chevron: entry.chevron,
          active: entry.active,
          tooltip: entry.tooltip,
          inert,
          onActivate: activate(entry.id),
        })

      case "audio":
        return AudioRow({
          id: entry.id,
          icon: slotSource(entry),
          title: entry.title,
          subtitle: entry.subtitle,
          iconSize: entry.iconSize,
          value: entry.value,
          muted: entry.muted,
          tooltip: entry.tooltip,
          inert,
          onActivate: activate(entry.id),
          onToggleMute: activate(`${entry.id}:mute`),
          onChange:
            inert || handlers?.setValue === undefined
              ? undefined
              : (value) => handlers.setValue?.(entry.id, value),
        })

      case "detail":
        return DetailRow({
          id: entry.id,
          label: entry.label,
          value: entry.value,
          inert,
        })

      case "section-header":
        return SectionHeader({
          id: entry.id,
          title: entry.title,
          count: entry.count,
          inert,
        })

      case "divider":
        return Divider({ id: entry.id })

      case "empty":
        return EmptyState({
          id: entry.id,
          title: entry.title,
          body: entry.body,
          actionLabel: entry.actionLabel,
          icon:
            entry.slot === undefined ? undefined : slotSource(entry.slot),
          inert,
          onActivate: activate(entry.id),
        })

      case "hero":
        return Hero({
          id: entry.id,
          variant: entry.variant,
          primary: entry.primary,
          secondary: entry.secondary,
          inert,
        })

      case "disclosure": {
        const nested = entry.elements.flatMap((child) => {
          const rendered = element(child)
          return rendered === null ? [] : [rendered]
        })
        return DisclosureRow({
          id: entry.id,
          title: entry.title,
          count: entry.count,
          expanded: entry.expanded,
          elements: nested,
          inert,
          onToggle: activate(entry.id),
        })
      }

      case "footer-row":
        return FooterRow({
          id: entry.id,
          title: entry.title,
          note: entry.note,
          hint: entry.hint,
          icon: slotSource(entry),
          inert,
          onActivate: activate(entry.id),
        })

      default:
        return control(entry)
    }
  }

  const elements = (
    entries: readonly DesktopPanelElement[],
  ): DesktopNode[] =>
    entries.flatMap((entry) => {
      const rendered = element(entry)
      return rendered === null ? [] : [rendered]
    })

  const section = (entry: DesktopPanelSection): DesktopNode | null => {
    if (!isDesktopItemVisible(entry, state)) return null
    return PanelSection({
      id: entry.id,
      kind: entry.kind,
      title: entry.title,
      subtitle: entry.subtitle,
      class: entry.class,
      elements: elements(entry.elements),
      expanded: entry.expanded,
      inert,
      onToggle: activate(entry.id),
    })
  }

  const headerControls = [
    ...(panel.header?.control === undefined ? [] : [panel.header.control]),
    ...(panel.header?.controls ?? []),
  ].flatMap((entry) => {
    const rendered = control(entry)
    return rendered === null ? [] : [rendered]
  })

  const header: DesktopNode | undefined =
    panel.header === undefined
      ? undefined
      : PanelHeader({
          id: `${panel.id}:header`,
          family: panel.family,
          title: panel.header.title,
          subtitle: panel.header.subtitle,
          reading: panel.header.reading,
          back: panel.header.back,
          icon:
            panel.header.slot === undefined
              ? undefined
              : slotSource(panel.header.slot),
          controls: headerControls,
          inert,
          onBack:
            inert || handlers?.back === undefined
              ? undefined
              : () => handlers.back?.(panel.id),
        })

  const sections = panel.sections.flatMap((entry) => {
    const rendered = section(entry)
    return rendered === null ? [] : [rendered]
  })

  const footer = elements(panel.footer ?? [])

  return {
    id: panel.id,
    title: panel.title,
    family: panel.family,
    role: panel.role,
    triggerNodeId: panel.trigger?.nodeId ?? null,
    parent: panel.parent ?? null,
    keyboard: panel.keyboard === true,
    width: panel.width ?? null,
    node: PanelFrame({
      id: panel.id,
      class: panel.class,
      width: panel.width,
      scroll: panel.scroll,
      header,
      sections,
      footer,
      inert,
      visible: isDesktopItemVisible(panel, state),
    }),
  }
}

/** Render every panel in the descriptor, in declared order. */
export function renderDesktopPanels(
  descriptor: Pick<DesktopBarDescriptor, "panels" | "state">,
  options: DesktopPanelRenderOptions,
): DesktopPanelRender[] {
  const state = options.state ?? descriptor.state ?? {}
  return (descriptor.panels ?? []).map((panel) =>
    renderDesktopPanel(panel, { ...options, state }),
  )
}
