/**
 * The AGS/GTK host adapter for the desktop kit (REQ-022).
 *
 * This is the ONLY file in the kit that imports `ags`/`gi://`. The components
 * in `./views.ts` are pure; this renderer maps their typed tree onto the same
 * GTK widgets/classes the bar already uses, so the visual result is the real
 * bar. Both apps mount the same renderer.
 *
 * Reactivity: a component prop may be a static value or an accessor. Static
 * values are assigned once; accessors are read inside `createEffect`, which
 * keeps the widget tree static while its properties update. That is the same
 * contract gnim's JSX gives the bar today.
 */

import { Gtk } from "ags/gtk4"
import { createComputed, createEffect, type Accessor } from "ags"
import type { IconSource } from "../../ports/icon-source.ts"
import {
  readDesktopValue,
  type DesktopAlign,
  type DesktopValue,
  type DesktopBoxNode,
  type DesktopButtonNode,
  type DesktopCenterBoxNode,
  type DesktopImageNode,
  type DesktopLabelNode,
  type DesktopNode,
  type DesktopOrientation,
  type DesktopScrollNode,
  type DesktopScrollPolicy,
  type DesktopSliderNode,
  type DesktopSwitchNode,
} from "./views.ts"

/** Draw a tagged `IconSource` into a `Gtk.Image`; null clears it. */
export function applyDesktopIcon(image: Gtk.Image, source: IconSource | null): void {
  if (source === null) image.set_from_file("")
  else if (source.kind === "file") image.set_from_file(source.path)
  else image.set_from_icon_name(source.name)
}

/**
 * A static prop or a gnim accessor. gnim's `Accessor<T>` is not a bare
 * `() => T` (it also carries `peek`), so an accessor prop is wrapped in
 * `createComputed`; a static value stays a static value.
 */
function prop<T>(value: DesktopValue<T> | undefined): T | Accessor<T> | undefined {
  if (value === undefined) return undefined
  if (typeof value !== "function") return value
  return createComputed(() => readDesktopValue(value as DesktopValue<T>))
}

function align(value: DesktopAlign | undefined): Gtk.Align | undefined {
  switch (value) {
    case "start":
      return Gtk.Align.START
    case "center":
      return Gtk.Align.CENTER
    case "end":
      return Gtk.Align.END
    case "fill":
      return Gtk.Align.FILL
    default:
      return undefined
  }
}

function orientation(value: DesktopOrientation | undefined): Gtk.Orientation | undefined {
  switch (value) {
    case "horizontal":
      return Gtk.Orientation.HORIZONTAL
    case "vertical":
      return Gtk.Orientation.VERTICAL
    default:
      return undefined
  }
}

/**
 * Render one node. Exported for tests/consumers that compose a small subtree;
 * the workbench normally renders the `bar` and `panel` roots returned by
 * `renderDesktopBar`.
 */
export function DesktopNodeView({ node }: { node: DesktopNode }): JSX.Element {
  return renderNode(node)
}

function renderNodes(nodes: readonly DesktopNode[]): JSX.Element[] {
  return nodes.map((node) => renderNode(node))
}

function renderNode(node: DesktopNode): JSX.Element {
  switch (node.kind) {
    case "centerbox":
      return centerBox(node)
    case "box":
      return box(node)
    case "button":
      return button(node)
    case "label":
      return label(node)
    case "image":
      return image(node)
    case "slider":
      return slider(node)
    case "switch":
      return switchWidget(node)
    case "scroll":
      return scroll(node)
  }
}

function centerBox(node: DesktopCenterBoxNode): JSX.Element {
  return (
    <centerbox
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      heightRequest={node.props.heightRequest}
      widthRequest={node.props.widthRequest}
    >
      <box $type="start">{renderNodes(node.start)}</box>
      <box $type="center">{renderNodes(node.center)}</box>
      <box $type="end">{renderNodes(node.end)}</box>
    </centerbox>
  )
}

function box(node: DesktopBoxNode): JSX.Element {
  return (
    <box
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      spacing={node.props.spacing}
      orientation={orientation(node.props.orientation)}
      hexpand={node.props.hexpand}
      vexpand={node.props.vexpand}
      valign={align(node.props.valign)}
      halign={align(node.props.halign)}
      widthRequest={node.props.widthRequest}
      heightRequest={node.props.heightRequest}
    >
      {renderNodes(node.children)}
    </box>
  )
}

function button(node: DesktopButtonNode): JSX.Element {
  return (
    <button
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      tooltipText={prop(node.props.tooltipText)}
      canFocus={node.props.canFocus}
      sensitive={prop(node.props.sensitive)}
      halign={align(node.props.halign)}
      valign={align(node.props.valign)}
      widthRequest={node.props.widthRequest}
      heightRequest={node.props.heightRequest}
      onClicked={
        node.props.onClicked === undefined ? undefined : () => node.props.onClicked?.()
      }
    >
      {renderNodes(node.children)}
    </button>
  )
}

function label(node: DesktopLabelNode): JSX.Element {
  return (
    <label
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      label={prop(node.props.label)}
      xalign={node.props.xalign}
      hexpand={node.props.hexpand}
      halign={align(node.props.halign)}
      valign={align(node.props.valign)}
    />
  )
}

function image(node: DesktopImageNode): JSX.Element {
  return (
    <image
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      pixel_size={node.props.pixelSize}
      valign={align(node.props.valign)}
      halign={align(node.props.halign)}
      $={(self) => {
        createEffect(() => applyDesktopIcon(self, readDesktopValue(node.props.source)))
      }}
    />
  )
}

function slider(node: DesktopSliderNode): JSX.Element {
  return (
    <slider
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      min={node.props.min}
      max={node.props.max}
      step={node.props.step}
      value={prop(node.props.value)}
      hexpand={node.props.hexpand}
      drawValue={node.props.drawValue}
      sensitive={prop(node.props.sensitive)}
      onNotifyValue={
        node.props.onChange === undefined
          ? undefined
          : (self: { get_value: () => number }) => node.props.onChange?.(self.get_value())
      }
    />
  )
}

function switchWidget(node: DesktopSwitchNode): JSX.Element {
  return (
    <switch
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      active={prop(node.props.active)}
      sensitive={prop(node.props.sensitive)}
      valign={Gtk.Align.CENTER}
      widthRequest={node.props.widthRequest}
      heightRequest={node.props.heightRequest}
      onNotifyActive={
        node.props.onToggled === undefined
          ? undefined
          : (self: { get_active: () => boolean }) =>
              node.props.onToggled?.(self.get_active())
      }
    />
  )
}

function policy(value: DesktopScrollPolicy | undefined): Gtk.PolicyType | undefined {
  switch (value) {
    case "never":
      return Gtk.PolicyType.NEVER
    case "automatic":
      return Gtk.PolicyType.AUTOMATIC
    case "always":
      return Gtk.PolicyType.ALWAYS
    default:
      return undefined
  }
}

function scroll(node: DesktopScrollNode): JSX.Element {
  return (
    <scrolledwindow
      class={prop(node.props.class)}
      visible={prop(node.props.visible)}
      heightRequest={node.props.heightRequest}
      widthRequest={node.props.widthRequest}
      hscrollbarPolicy={policy(node.props.hscrollbar)}
      vscrollbarPolicy={policy(node.props.vscrollbar)}
      maxContentHeight={node.props.maxContentHeight}
      propagateNaturalHeight={node.props.propagateNaturalHeight}
      propagateNaturalWidth={node.props.propagateNaturalWidth}
    >
      {renderNode(node.child)}
    </scrolledwindow>
  )
}
