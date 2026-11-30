/**
 * The desktop panel layer (REQ-151).
 *
 * Everything here is PURE: typed `DesktopNode` trees, no `ags`, no `gi://`.
 * The bar renders these components live through `../../render.tsx`; the icon
 * workbench renders the same components inert from a fixture descriptor.
 */

export {
  CapabilityTile,
  PanelFrame,
  PanelHeader,
  PanelSection,
  type CapabilityTileProps,
  type PanelFrameProps,
  type PanelHeaderProps,
  type PanelSectionProps,
} from "./shells.ts"

export {
  DetailRow,
  DisclosureRow,
  Divider,
  EmptyState,
  FooterRow,
  Hero,
  SectionHeader,
  type DetailRowProps,
  type DisclosureRowProps,
  type DividerProps,
  type EmptyStateProps,
  type FooterRowProps,
  type HeroProps,
  type SectionHeaderProps,
} from "./rows.ts"

export {
  ActionButton,
  IconToggle,
  PathChip,
  SegmentedControl,
  SliderControl,
  SwitchRow,
  type ActionButtonProps,
  type IconToggleProps,
  type PathChipProps,
  type SegmentedControlProps,
  type SliderControlProps,
  type SwitchRowProps,
} from "./controls.ts"

export {
  renderDesktopPanel,
  renderDesktopPanels,
  type DesktopPanelHandlers,
  type DesktopPanelRender,
  type DesktopPanelRenderOptions,
} from "./render.ts"
