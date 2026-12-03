/**
 * ags-platform — the public surface of the in-place platform package.
 *
 * Spine AD-17/AD-20: the platform is extracted IN-PLACE in dotfiles-v3 first,
 * then published. This package root is that extraction: the ports, the shared
 * adapters, and the one event client, in one unit with one entry point.
 *
 * PORTS (`./ports/*`) are PURE — no `gi://`, no `ags` — so they typecheck and
 * unit-test with no desktop stack (AD-2/AD-4). ADAPTERS (`./adapters/*`) bind
 * those ports to the host (Gio, Gtk, gnim). Consumers that resolve the package
 * by bare specifier (AD-17's `node_modules` shortcut) import the subpaths
 * declared in `package.json`'s `exports` map.
 *
 * The re-exports are EXPLICIT, not `export *`: `adapters/icon` re-exports the
 * icon contract it binds, so a star would collide.
 */

// --- ports: the pure platform surface (AD-4/AD-5/AD-7/AD-11/AD-12/AD-13) ---

export {
  CAPTURE_STATE_TOPIC,
  CONTROL_METHOD,
  DBUS_BUS_NAME,
  DBUS_OBJECT_PATH,
  DOMAIN_EVENT_SIGNAL,
  EMIT_METHOD,
  EVENTS_BUS_NAME,
  EVENTS_INTERFACE,
  EVENTS_OBJECT_PATH,
  HYDRATION_METHOD,
  HYDRATION_TIMEOUT_MS,
  JOBS_CLEARED_SIGNAL,
  NAME_OWNER_CHANGED_SIGNAL,
  RESERVED_EPOCH,
  RESERVED_SEQ,
  SPEEDTEST_STATE_TOPIC,
  DomainEventBusCore,
  asUint,
  isNewer,
  parseTopicState,
} from "./ports/event-client";
export type {
  DomainPayload,
  EventBusTransport,
  EventHub,
  EventMap,
  EventPayload,
  EventSource,
  Pair,
  ParsedTopicState,
  RestartHandler,
  TopicHandler,
} from "./ports/event-client";

export {
  ICON_SURFACES,
  explainIconSource,
  iconArtifactName,
  iconByStateKey,
  iconByVariant,
  iconGroupSurfaces,
  iconRowForSurface,
  iconStyleForSurface,
  iconVariantServes,
  isIconSurface,
  resolveIconSource,
} from "./ports/icon-source";
export type {
  IconBarMapping,
  IconBlankReason,
  IconGroup,
  IconProvider,
  IconRef,
  IconResolution,
  IconSource,
  IconSurface,
  IconVariant,
} from "./ports/icon-source";

// --- runtime icon source (REQ-153): live manifest first, bundled fallback ---
export {
  createManifestIconProvider,
  manifestArtifactName,
} from "./ports/icon-provider";
export type { ManifestIconProviderOptions } from "./ports/icon-provider";

export {
  createRuntimeIconProvider,
  iconWrongSurfaceWarning,
  resolveRuntimeIcon,
  resolveRuntimeVariant,
} from "./ports/icon-runtime";
export type {
  RuntimeIconCoreOptions,
  RuntimeManifestRead,
} from "./ports/icon-runtime";

export {
  ICON_MANIFEST_SCHEMA_VERSION,
  IconManifestError,
  readIconGroup,
  readIconManifest,
} from "./ports/icon-manifest";
export type { IconManifest } from "./ports/icon-manifest";

// --- tool-side consumer declarations (REQ-152/BUG-004): NOT in icons.json ---
export {
  ICON_CONSUMER_VERSION,
  ICON_CONTEXTS,
  ICON_SURFACE_FOR_CONTEXT,
  IconConsumerError,
  SKIN_SURFACE_ROLES,
  assertIconConsumers,
  iconConsumerAllows,
  iconConsumerCategorySurface,
  iconSurfaceForContext,
  isIconContext,
  lintIconConsumer,
  lintIconConsumers,
  readIconConsumerDeclaration,
  readIconConsumerList,
} from "./ports/icon-consumers";
export type {
  IconConsumerCategory,
  IconConsumerCollection,
  IconConsumerDeclaration,
  IconConsumerIssue,
  IconConsumerList,
  IconContext,
  SkinSurfaceRole,
} from "./ports/icon-consumers";

// --- the consumer manifest (doc 118): structure, slots and panel elements ---
// The old icon-consumers declaration above stays as the LEGACY bench/engine
// contract until the migration; new consumers author this manifest.
export {
  CONSUMER_ELEMENT_KINDS,
  CONSUMER_MANIFEST_VERSION,
  CONSUMER_REGISTRY_KEYS,
  ConsumerManifestError,
  isConsumerElementKind,
  lintConsumerManifest,
  lintConsumerNames,
  readConsumerManifest,
  readConsumerRegistry,
} from "./ports/consumer-manifest";
export type {
  ConsumerButtonElement,
  ConsumerComponentElement,
  ConsumerDisclosureElement,
  ConsumerElement,
  ConsumerElementKind,
  ConsumerEmptyElement,
  ConsumerFooterRowElement,
  ConsumerHeroElement,
  ConsumerIconBinding,
  ConsumerIconElement,
  ConsumerIconGroups,
  ConsumerIconToggleElement,
  ConsumerManifest,
  ConsumerManifestIssue,
  ConsumerPanel,
  ConsumerRegistry,
  ConsumerRegistryKey,
  ConsumerRowElement,
  ConsumerScript,
  ConsumerSectionHeaderElement,
  ConsumerSegmentOption,
  ConsumerSegmentedElement,
  ConsumerSliderElement,
  ConsumerSlot,
  ConsumerSlotBase,
  ConsumerSwitchElement,
  ConsumerTrigger,
} from "./ports/consumer-manifest";

// --- the live consumer-manifest loader (REQ-155) ---
// Apps read the runtime projection first and fall back to the bundled manifest.
export {
  loadRuntimeConsumerManifest,
  runtimeConsumerManifestPath,
} from "./adapters/consumer-runtime";
export {
  loadRuntimeConsumerManifest as loadRuntimeConsumerManifestCore,
} from "./ports/consumer-runtime";
export type { RuntimeConsumerManifest } from "./ports/consumer-runtime";

export { createPreferences } from "./ports/preferences";
export type { Preferences, PreferencesSource } from "./ports/preferences";

export { createNotifier, isCardIntent } from "./ports/notifier";
export type { NotificationIntent, Notifier, NotifierSinks } from "./ports/notifier";

export { contentSignature, createOverlayLifecycle } from "./ports/overlay-lifecycle";
export type {
  OverlayHooks,
  OverlayLifecycle,
  OverlayScheduler,
} from "./ports/overlay-lifecycle";

// --- app contract: manifest + palette-refresh + template conformance (REQ-012) ---

export {
  AGS_APP_MANIFEST_FILE,
  AGS_APP_MANIFEST_SCHEMA_VERSION,
  AGS_APP_PATH_SEGMENT_PATTERN,
  parseAgsAppManifest,
  validateAgsAppManifest,
} from "./ports/app-manifest";
export type {
  AgsAppManifest,
  AgsAppManifestIssue,
  AgsAppManifestLive,
  AgsAppManifestRestart,
  AgsAppManifestValidation,
  AgsAppMode,
} from "./ports/app-manifest";

export {
  PALETTE_REFRESH_COMMAND,
  createPaletteRefreshHandler,
} from "./ports/palette-refresh";
export type {
  PaletteRefresh,
  PaletteRefreshRequestHandler,
  PaletteRefreshResult,
} from "./ports/palette-refresh";

export { AGS_APP_REQUIRED_FILES, checkAppRepo } from "./ports/app-conformance";
export type {
  AppConformanceIssue,
  AppConformanceOptions,
  AppConformanceReport,
  AppRepoReader,
} from "./ports/app-conformance";

export {
  PALETTE_V1_ROLES,
  PALETTE_VERSION,
  PaletteParseError,
  missingPaletteRoles,
  paletteCssVariable,
  parsePaletteYaml,
  renderPaletteCss,
} from "./ports/palette";
export type { Palette, PaletteMode } from "./ports/palette";

// --- appearance.v3: one generation-bound apply, one monitored hop (REQ-019) ---

export {
  APPEARANCE_FORBIDDEN_TOKEN_GROUPS,
  APPEARANCE_PROVIDER_PRIORITY,
  APPEARANCE_TOKEN_GROUPS,
  APPEARANCE_VERSION,
  AppearanceManifestError,
  AppearanceParseError,
  appearanceValue,
  createAppearance as createAppearanceCore,
  createAppearanceValue,
  createReplacingAppearanceCssSink,
  GENERATION_HASH_PATTERN,
  GENERATION_MANIFEST_FILE,
  GENERATION_MANIFEST_VERSION,
  GENERATION_TOKENS_PATH,
  generationAppearanceTarget,
  isGenerationHash,
  parseAppearanceJson,
  parseAppearanceTokens,
  parseGenerationManifest,
  readAppearanceToken,
  resolveAppearancePaths,
  validateAppearanceCss,
} from "./ports/appearance";
export type {
  Appearance,
  AppearanceApplyResult,
  AppearanceCssHost,
  AppearanceCssSink,
  AppearanceListener,
  AppearanceMode,
  AppearanceModeValues,
  AppearanceOptions,
  AppearancePaths,
  AppearanceTokenGroup,
  AppearanceTokenSource,
  AppearanceTokens,
  AppearanceTokenValue,
  GenerationAppearanceTarget,
  GenerationManifest,
} from "./ports/appearance";

export {
  APPEARANCE_REFRESH_COMMAND,
  createAppearanceRefreshHandler,
} from "./ports/appearance-refresh";
export type {
  AppearanceRefreshRequestHandler,
  AppearanceRefreshResponse,
  AppearanceRefreshWork,
  AppearanceRefreshWorkResult,
} from "./ports/appearance-refresh";

export {
  composeThemeCss,
  createReplacingCssSink,
  createTheme,
} from "./ports/theme";
export type {
  CssProviderHandle,
  CssProviderHost,
  CssSink,
  PaletteListener,
  Theme,
  ThemeOptions,
} from "./ports/theme";

export type { ReactiveRuntime, ReadAccessor, Setter } from "./ports/reactive";

export {
  SKIN_FORBIDDEN_TOKEN_GROUPS,
  SKIN_PROVIDER_PRIORITY,
  SKIN_TOKEN_GROUPS,
  SKIN_VERSION,
  SkinParseError,
  composeSkinCss,
  createReplacingSkinCssSink,
  createSkin,
  createSkinValue,
  isRoleExpression,
  parseSkinJson,
  readSkinToken,
  skinTokenValue,
  validateRoleExpression,
  validateSkinCss,
} from "./ports/skin";
export type {
  Skin,
  SkinCssHost,
  SkinCssSink,
  SkinListener,
  SkinOptions,
  SkinTokenGroup,
  SkinTokenSource,
  SkinTokens,
  SkinTokenValue,
} from "./ports/skin";

// --- adapters: the host bindings and the bound singletons the bar uses ---

export { agsRuntime } from "./adapters/astal";
export { domainEvents, publishSpeedTestState } from "./adapters/event-bus";
export type {
  SpeedTestMeasurements,
  SpeedTestReason,
  SpeedTestState,
  SpeedTestTrigger,
} from "./adapters/event-bus";
export { manifestSchemaVersion, registry } from "./adapters/icon-registry";
export { registryProvider, resolveIcon } from "./adapters/icon";
export {
  RUNTIME_ICON_MANIFEST,
  RUNTIME_ICONS_DIR,
  runtimeIconProvider,
  runtimeResolveIcon,
  runtimeResolveVariant,
} from "./adapters/icon-runtime";
export type { RuntimeIconProviderOptions } from "./adapters/icon-runtime";
export { notifier } from "./adapters/notifier";
export { idleScheduler, overlayLifecycle } from "./adapters/overlay-lifecycle";
export { preferences } from "./adapters/preferences";
export {
  APPEARANCE_CSS_PATH,
  APPEARANCE_GENERATIONS_PATH,
  APPEARANCE_MANIFEST_PATH,
  APPEARANCE_TOKENS_PATH,
  APPEARANCE_WATCH_PATH,
  APPEARANCE_WATCH_POINTER,
  appearance,
  createAppearance,
} from "./adapters/appearance";
export type { AppearanceAdapterOptions } from "./adapters/appearance";

// Deprecated v1 aliases, kept for one release while the apps migrate to
// Appearance. New code uses `createAppearance`/`appearance`, not Theme/Skin.
export {
  SKIN_CSS_PATH,
  SKIN_CSS_POINTER,
  SKIN_JSON_PATH,
  SKIN_JSON_POINTER,
  SKIN_LEGACY_CSS_PATH,
  SKIN_PALETTE_PATH,
  createAppSkin,
  createAppSkinValue,
  skin,
  skinValue,
} from "./adapters/skin";
export type { AppSkinOptions } from "./adapters/skin";
export { theme } from "./adapters/theme";

// --- desktop kit: one typed bar descriptor + pure presentational components (REQ-022) ---

export {
  ALWAYS,
  DESKTOP_DESCRIPTOR_SCHEMA_VERSION,
  DESKTOP_METRICS,
  DesktopDescriptorError,
  desktopBarItems,
  desktopMetrics,
  desktopPanel,
  desktopPanelElements,
  desktopPanels,
  desktopPanelsForTrigger,
  isDesktopItemVisible,
  isDesktopVisible,
  parseDesktopDescriptor,
  validateDesktopDescriptor,
} from "./kit/desktop/descriptor";
export type {
  DesktopAudioItem,
  DesktopAudioRow,
  DesktopBarDescriptor,
  DesktopBarItem,
  DesktopBarSections,
  DesktopButtonControl,
  DesktopClockItem,
  DesktopCondition,
  DesktopConnectivityRow,
  DesktopDetailElement,
  DesktopDisclosureElement,
  DesktopDividerElement,
  DesktopEmptyElement,
  DesktopFooterElement,
  DesktopHeroElement,
  DesktopIconItem,
  DesktopIconToggleControl,
  DesktopItemBase,
  DesktopMetrics,
  DesktopPanelControl,
  DesktopPanelDefinition,
  DesktopPanelDescriptor,
  DesktopPanelElement,
  DesktopPanelFamily,
  DesktopPanelHeader,
  DesktopPanelOpenerItem,
  DesktopPanelRole,
  DesktopPanelRow,
  DesktopPanelSection,
  DesktopPanelSectionKind,
  DesktopPanelTrigger,
  DesktopPathChipControl,
  DesktopSectionHeaderElement,
  DesktopSegmentOption,
  DesktopSegmentedControl,
  DesktopSliderControl,
  DesktopSlot,
  DesktopState,
  DesktopStateValue,
  DesktopSwitchControl,
  DesktopWorkspacesItem,
} from "./kit/desktop/descriptor";
export {
  AudioRow,
  AudioWidget,
  BarShell,
  Clock,
  IconSlot,
  LevelControl,
  PanelOpener,
  PanelRow,
  PanelShell,
  SwitchControl,
  WorkspaceIndicator,
  desktopClass,
  readDesktopValue,
  renderDesktopBar,
} from "./kit/desktop/views";
export type {
  AudioRowProps,
  AudioWidgetProps,
  BarShellProps,
  ClockProps,
  DesktopAlign,
  DesktopButtonNode,
  DesktopButtonProps,
  DesktopBoxNode,
  DesktopBoxProps,
  DesktopCenterBoxNode,
  DesktopCenterBoxProps,
  DesktopIconResolver,
  DesktopImageNode,
  DesktopImageProps,
  DesktopLabelNode,
  DesktopLabelProps,
  DesktopNode,
  DesktopOrientation,
  DesktopRender,
  DesktopRenderHandlers,
  DesktopRenderOptions,
  DesktopScrollNode,
  DesktopScrollPolicy,
  DesktopScrollProps,
  DesktopSliderNode,
  DesktopSliderProps,
  DesktopSwitchNode,
  DesktopSwitchProps,
  DesktopValue,
  IconSlotProps,
  LevelControlProps,
  PanelOpenerProps,
  PanelRowProps,
  PanelShellProps,
  SwitchControlProps,
  WorkspaceIndicatorProps,
} from "./kit/desktop/views";

// --- desktop panels: every bar popup as kit components + descriptor data (REQ-151) ---

export {
  ActionButton,
  CapabilityTile,
  DetailRow,
  DisclosureRow,
  Divider,
  EmptyState,
  FooterRow,
  Hero,
  IconToggle,
  PanelFrame,
  PanelHeader,
  PanelSection,
  PathChip,
  SectionHeader,
  SegmentedControl,
  SliderControl,
  SwitchRow,
  renderDesktopPanel,
  renderDesktopPanels,
} from "./kit/desktop/panels";
export type {
  ActionButtonProps,
  CapabilityTileProps,
  DesktopPanelHandlers,
  DesktopPanelRender,
  DesktopPanelRenderOptions,
  DetailRowProps,
  DisclosureRowProps,
  DividerProps,
  EmptyStateProps,
  FooterRowProps,
  HeroProps,
  IconToggleProps,
  PanelFrameProps,
  PanelHeaderProps,
  PanelSectionProps,
  PathChipProps,
  SectionHeaderProps,
  SegmentedControlProps,
  SliderControlProps,
  SwitchRowProps,
} from "./kit/desktop/panels";
