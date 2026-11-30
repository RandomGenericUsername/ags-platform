/**
 * The workbench's panel inventory fixture (REQ-151).
 *
 * Every panel/popup the bar can open, expressed with the platform descriptor,
 * with the SAME shape the bar emits: one entry per panel, each naming the bar
 * control that opens it (`trigger.nodeId`), the panel's header, sections, rows,
 * controls and every icon slot as `(group, surface, stateKey)`.
 *
 * The panel inventory and the bar source paths it was lifted FROM are listed in
 * `tickets/REQ-151-desktop-panels/ticket.md`. This module is pure data: no
 * functions, no class instances, so the round-trip test can JSON-parse it.
 */

import type { DesktopPanelDefinition } from "../../kit/desktop/descriptor.ts"

const PANEL_SURFACE = "dark-glass" as const

/** Settings panel — the MainView card stack (Wi-Fi, Bluetooth, Hyprmod, Display, Sound). */
const settingsPanel: DesktopPanelDefinition = {
  id: "panel-settings",
  title: "Settings",
  family: "settings",
  role: "main",
  class: "settings-surface",
  width: 312,
  trigger: { nodeId: "panel-opener", openStateKey: "settingsOpen" },
  sections: [
    {
      id: "panel-settings-wifi-tile",
      kind: "tile",
      title: "Wi-Fi",
      subtitle: "garuda-5G · 82%",
      elements: [
        {
          kind: "icon-toggle",
          id: "panel-settings-wifi-power",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "wifi-signal-full",
          offStateKey: "wifi-off",
          value: true,
          tooltip: "Toggle Wi-Fi",
        },
      ],
    },
    {
      id: "panel-settings-bluetooth-tile",
      kind: "tile",
      title: "Bluetooth",
      subtitle: "Garuda Buds · 76%",
      elements: [
        {
          kind: "icon-toggle",
          id: "panel-settings-bluetooth-power",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "bluetooth",
          offStateKey: "bluetooth-off",
          value: true,
          tooltip: "Toggle Bluetooth",
        },
      ],
    },
    {
      id: "panel-settings-hyprmod",
      kind: "plain",
      elements: [
        {
          kind: "button",
          id: "panel-hyprmod",
          label: "Hyprmod",
          style: "mini",
          slot: {
            group: "settings-panel",
            surface: PANEL_SURFACE,
            stateKey: "hyprmod",
          },

        },
      ],
    },
    {
      id: "panel-settings-display",
      kind: "card",
      title: "Display",
      elements: [
        {
          kind: "slider",
          id: "panel-brightness",
          group: "brightness",
          surface: PANEL_SURFACE,
          stateKey: "default",
          value: 64,
          iconSize: 16,
          tooltip: "Brightness",
        },
      ],
    },
    {
      id: "panel-settings-sound",
      kind: "card",
      title: "Sound",
      elements: [
        {
          kind: "slider",
          id: "panel-volume",
          group: "volume",
          surface: PANEL_SURFACE,
          stateKey: "volume-medium",
          value: 62,
          iconSize: 17,
          tooltip: "Toggle mute",
        },
      ],
    },
  ],
}

/** Settings → Wi-Fi sub-page (the subview, not the popup). */
const settingsWifiPage: DesktopPanelDefinition = {
  id: "panel-settings-wifi",
  title: "Wi-Fi (settings page)",
  family: "settings",
  role: "page",
  parent: "panel-settings",
  class: "settings-surface",
  width: 312,
  keyboard: true,
  trigger: { nodeId: "panel-settings-wifi-tile" },
  header: {
    back: true,
    title: "Wi-Fi",
    controls: [
      {
        kind: "switch",
        id: "panel-settings-wifi-header-power",
        label: "Wi-Fi",
        value: true,
      },
    ],
  },
  sections: [
    {
      id: "panel-settings-wifi-list",
      kind: "list",
      title: "Known Networks",
      elements: [
        {
          kind: "row",
          id: "panel-settings-wifi-known",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "wifi-signal-full",
          iconSize: 30,
          title: "garuda-5G",
          subtitle: "Saved · 82%",
          chevron: true,
          active: true,
        },
        {
          kind: "detail",
          id: "panel-settings-wifi-detail",
          label: "IP / iface",
          value: "192.168.1.42 · wlan0",
        },
        { kind: "divider", id: "panel-settings-wifi-divider" },
        {
          kind: "disclosure",
          id: "panel-settings-wifi-other",
          title: "Other Networks",
          expanded: false,
          elements: [
            {
              kind: "row",
              id: "panel-settings-wifi-other-row",
              group: "settings-panel",
              surface: PANEL_SURFACE,
              stateKey: "wifi-signal-low",
              iconSize: 30,
              title: "Cafe Guest",
              subtitle: "Open network",
              chevron: true,
            },
          ],
        },
      ],
    },
  ],
  footer: [
    {
      kind: "footer-row",
      id: "panel-settings-wifi-footer",
      group: "settings-panel",
      surface: PANEL_SURFACE,
      stateKey: "settings",
      title: "Wi-Fi Settings",
      note: "opens nm-connection-editor",
    },
  ],
}

/** Settings → Bluetooth sub-page. */
const settingsBluetoothPage: DesktopPanelDefinition = {
  id: "panel-settings-bluetooth",
  title: "Bluetooth (settings page)",
  family: "settings",
  role: "page",
  parent: "panel-settings",
  class: "settings-surface",
  width: 312,
  trigger: { nodeId: "panel-settings-bluetooth-tile" },
  header: {
    back: true,
    title: "Bluetooth",
    controls: [
      {
        kind: "switch",
        id: "panel-settings-bluetooth-header-power",
        label: "Bluetooth",
        value: true,
      },
    ],
  },
  sections: [
    {
      id: "panel-settings-bluetooth-list",
      kind: "list",
      title: "Connected",
      elements: [
        {
          kind: "row",
          id: "panel-settings-bluetooth-connected",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "bluetooth-signal-full",
          iconSize: 30,
          title: "Garuda Buds",
          subtitle: "Connected · 76%",
          chevron: true,
          active: true,
        },
        {
          kind: "detail",
          id: "panel-settings-bluetooth-adapter",
          label: "Adapter",
          value: "hci0 · 00:1A:7D:DA:71:13",
        },
      ],
    },
    {
      id: "panel-settings-bluetooth-disclosure",
      kind: "disclosure",
      title: "Nearby",
      subtitle: "(3)",
      expanded: false,
      elements: [
        {
          kind: "row",
          id: "panel-settings-bluetooth-nearby",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "bluetooth-signal-low",
          iconSize: 30,
          title: "Pixel Buds",
          subtitle: "Not connected",
          chevron: true,
        },
      ],
    },
  ],
  footer: [
    {
      kind: "footer-row",
      id: "panel-settings-bluetooth-footer",
      group: "settings-panel",
      surface: PANEL_SURFACE,
      stateKey: "settings",
      title: "Bluetooth Settings",
      note: "opens blueman-manager",
    },
  ],
}

/** The Wi-Fi popup (bar-anchored, 352 px). */
const wifiPopup: DesktopPanelDefinition = {
  id: "panel-wifi-popup",
  title: "Wi-Fi popup",
  family: "wifi",
  role: "popover",
  class: "wifi-panel",
  width: 352,
  scroll: true,
  keyboard: true,
  trigger: { nodeId: "network", openStateKey: "wifiOpen" },
  header: {
    title: "Wi-Fi",
    subtitle: "garuda-5G · Excellent · WPA2",
    slot: {
      group: "settings-panel",
      surface: PANEL_SURFACE,
      stateKey: "wifi",
    },
    controls: [
      {
        kind: "switch",
        id: "panel-wifi-popup-power",
        label: "Wi-Fi",
        value: true,
      },
      {
        kind: "button",
        id: "panel-wifi-popup-gear",
        label: "Speed test settings",
        style: "ghost",
        slot: {
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "settings",
        },

      },
    ],
  },
  sections: [
    {
      id: "panel-wifi-popup-hero",
      kind: "card",
      title: "Connected",
      elements: [
        {
          kind: "hero",
          id: "panel-wifi-popup-ssid",
          primary: "garuda-5G",
          secondary: "Excellent · WPA2 · Connected",
        },
        {
          kind: "detail",
          id: "panel-wifi-popup-ip",
          label: "IP / iface",
          value: "192.168.1.42 · wlan0",
        },
        {
          kind: "detail",
          id: "panel-wifi-popup-mac",
          label: "MAC",
          value: "A4:83:E7:12:9C:04",
        },
        {
          kind: "section-header",
          id: "panel-wifi-popup-speedtest-header",
          title: "Speed test",
        },
        {
          kind: "detail",
          id: "panel-wifi-popup-speedtest-down",
          label: "Download",
          value: "412 Mbps",
        },
        {
          kind: "detail",
          id: "panel-wifi-popup-speedtest-up",
          label: "Upload",
          value: "38 Mbps",
        },
        {
          kind: "detail",
          id: "panel-wifi-popup-speedtest-ping",
          label: "Ping",
          value: "9 ms",
        },
      ],
    },
    {
      id: "panel-wifi-popup-known",
      kind: "list",
      title: "Known",
      elements: [
        {
          kind: "row",
          id: "panel-wifi-popup-known-row",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "wifi-signal-full",
          iconSize: 30,
          title: "garuda-5G",
          subtitle: "Saved",
          active: true,
          chevron: false,
        },
        {
          kind: "disclosure",
          id: "panel-wifi-popup-nearby",
          title: "Nearby",
          count: "8",
          expanded: false,
          elements: [
            {
              kind: "row",
              id: "panel-wifi-popup-nearby-row",
              group: "settings-panel",
              surface: PANEL_SURFACE,
              stateKey: "wifi-signal-low",
              iconSize: 30,
              title: "eduroam",
              subtitle: "Secured",
              chevron: false,
            },
          ],
        },
      ],
    },
  ],
  footer: [
    {
      kind: "footer-row",
      id: "panel-wifi-popup-footer",
      group: "settings-panel",
      surface: PANEL_SURFACE,
      stateKey: "settings",
      title: "Network settings",
      note: "opens nm-connection-editor",
      hint: "Open",
    },
  ],
}

/** The Bluetooth popup (352 px). */
const bluetoothPopup: DesktopPanelDefinition = {
  id: "panel-bluetooth-popup",
  title: "Bluetooth popup",
  family: "bluetooth",
  role: "popover",
  class: "bt-panel",
  width: 352,
  scroll: true,
  trigger: { nodeId: "bluetooth", openStateKey: "bluetoothOpen" },
  header: {
    title: "Bluetooth",
    subtitle: "1 connected · scanning",
    slot: {
      group: "settings-panel",
      surface: PANEL_SURFACE,
      stateKey: "bluetooth",
    },
    controls: [
      {
        kind: "switch",
        id: "panel-bluetooth-popup-power",
        label: "Bluetooth",
        value: true,
      },
    ],
  },
  sections: [
    {
      id: "panel-bluetooth-popup-connected",
      kind: "list",
      title: "Connected",
      elements: [
        {
          kind: "row",
          id: "panel-bluetooth-popup-connected-row",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "bluetooth-signal-full",
          iconSize: 30,
          title: "Garuda Buds",
          subtitle: "Connected · 76%",
          active: true,
          chevron: false,
        },
        {
          kind: "detail",
          id: "panel-bluetooth-popup-battery",
          label: "Battery",
          value: "76%",
        },
      ],
    },
    {
      id: "panel-bluetooth-popup-devices",
      kind: "list",
      title: "Paired",
      elements: [
        {
          kind: "row",
          id: "panel-bluetooth-popup-paired-row",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "bluetooth-signal-low",
          iconSize: 30,
          title: "MX Master 3",
          subtitle: "Paired",
          chevron: false,
        },
      ],
    },
    {
      id: "panel-bluetooth-popup-nearby-section",
      kind: "disclosure",
      title: "Nearby",
      subtitle: "(2)",
      expanded: true,
      elements: [
        {
          kind: "row",
          id: "panel-bluetooth-popup-nearby-row",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: "bluetooth-signal-low",
          iconSize: 30,
          title: "Pixel Buds",
          subtitle: "Not connected",
          chevron: false,
        },
      ],
    },
  ],
  footer: [
    {
      kind: "footer-row",
      id: "panel-bluetooth-popup-footer",
      group: "settings-panel",
      surface: PANEL_SURFACE,
      stateKey: "settings",
      title: "Bluetooth Settings",
      note: "opens blueman-manager",
    },
  ],
}

/** The battery popup (312 px): hero, power-mode rail, variant rail, deep link. */
const batteryPopup: DesktopPanelDefinition = {
  id: "panel-battery-popup",
  title: "Battery popup",
  family: "battery",
  role: "popover",
  width: 312,
  trigger: { nodeId: "battery", openStateKey: "batteryOpen" },
  header: {
    title: "Battery",
    reading: "75%",
    slot: {
      group: "battery",
      surface: PANEL_SURFACE,
      stateKey: "discharging-75",
    },
  },
  sections: [
    {
      id: "panel-battery-popup-hero",
      kind: "plain",
      elements: [
        {
          kind: "hero",
          id: "panel-battery-popup-remaining",
          variant: "battery",
          primary: "3 h 10 m",
          secondary: "remaining",
        },
        { kind: "divider", id: "panel-battery-popup-divider" },
        {
          kind: "section-header",
          id: "panel-battery-popup-mode-header",
          title: "POWER MODE",
        },
        {
          kind: "segmented",
          id: "panel-battery-popup-mode",
          variant: "variant",
          options: [
            { id: "powersave", label: "Power Saver" },
            { id: "balanced", label: "Balanced", active: true },
            { id: "performance", label: "Performance" },
          ],
        },
        {
          kind: "segmented",
          id: "panel-battery-popup-variant",
          variant: "variant",
          label: "VARIANT",
          options: [
            { id: "balanced-low", label: "Balanced", active: true },
            { id: "balanced-high", label: "Balanced++" },
          ],
        },
      ],
    },
  ],
  footer: [
    {
      kind: "footer-row",
      id: "panel-battery-popup-footer",
      group: "settings-panel",
      surface: PANEL_SURFACE,
      stateKey: "settings",
      title: "Power Options",
      note: "opens power-options-gtk",
    },
  ],
}

/** The sound panel (352 px popover): output hero, deck tabs, input section. */
const audioPanel: DesktopPanelDefinition = {
  id: "panel-audio",
  title: "Sound panel",
  family: "audio",
  role: "popover",
  class: "audio-panel",
  width: 352,
  scroll: true,
  trigger: { nodeId: "volume", openStateKey: "audioOpen" },
  sections: [
    {
      id: "panel-audio-output",
      kind: "plain",
      elements: [
        {
          kind: "section-header",
          id: "panel-audio-output-header",
          title: "Output",
        },
        {
          kind: "hero",
          id: "panel-audio-output-level",
          variant: "audio",
          primary: "62",
          secondary: "%",
        },
        {
          kind: "row",
          id: "panel-audio-output-device",
          group: "volume",
          surface: PANEL_SURFACE,
          stateKey: "volume-medium",
          title: "Speakers",
          subtitle: "Default",
          chevron: true,
        },
        {
          kind: "slider",
          id: "panel-audio-output-slider",
          group: "volume",
          surface: PANEL_SURFACE,
          stateKey: "volume-medium",
          value: 62,
          iconSize: 17,
          tooltip: "Toggle mute",
        },
        {
          kind: "button",
          id: "panel-audio-gear",
          label: "Settings",
          style: "ghost",
          slot: {
            group: "settings-panel",
            surface: PANEL_SURFACE,
            stateKey: "settings",
          },

        },
      ],
    },
    {
      id: "panel-audio-deck",
      kind: "plain",
      elements: [
        {
          kind: "segmented",
          id: "panel-audio-deck-tabs",
          variant: "chip",
          options: [
            { id: "playing", label: "Playing", active: true },
            { id: "mixer", label: "Mixer" },
          ],
        },
        {
          kind: "row",
          id: "panel-audio-track",
          group: "media",
          surface: PANEL_SURFACE,
          stateKey: "playing",
          title: "Blind Spot",
          subtitle: "Låpsley",
          chevron: false,
        },
      ],
    },
    {
      id: "panel-audio-input",
      kind: "disclosure",
      title: "Input",
      subtitle: "Microphone",
      expanded: false,
      elements: [
        {
          kind: "slider",
          id: "panel-audio-input-slider",
          group: "microphone",
          surface: PANEL_SURFACE,
          stateKey: "microphone-mic-on",
          value: 40,
          iconSize: 17,
          tooltip: "Toggle mute",
        },
      ],
    },
  ],
}

/** The now-playing dropdown (300 px). */
const trayPopup: DesktopPanelDefinition = {
  id: "panel-tray",
  title: "Now playing",
  family: "tray",
  role: "popover",
  class: "audio-tray",
  width: 300,
  scroll: false,
  trigger: { nodeId: "media-strip", openStateKey: "trayOpen" },
  sections: [
    {
      id: "panel-tray-body",
      kind: "plain",
      elements: [
        {
          kind: "section-header",
          id: "panel-tray-caption",
          title: "Now playing",
        },
        {
          kind: "row",
          id: "panel-tray-track",
          group: "media",
          surface: PANEL_SURFACE,
          stateKey: "playing",
          title: "Blind Spot",
          subtitle: "Låpsley",
          chevron: false,
        },
        {
          kind: "disclosure",
          id: "panel-tray-players",
          title: "Players",
          expanded: true,
          elements: [
            {
              kind: "row",
              id: "panel-tray-player-row",
              group: "media",
              surface: PANEL_SURFACE,
              stateKey: "playing",
              title: "Spotify",
              subtitle: "Blind Spot",
              active: true,
              chevron: false,
            },
          ],
        },
      ],
    },
  ],
  footer: [
    {
      kind: "button",
      id: "panel-tray-open",
      label: "Open sound panel",
      style: "primary",
      slot: {
        group: "volume",
        surface: PANEL_SURFACE,
        stateKey: "volume-medium",
      },

    },
  ],
}

/** The sound panel's gear popover (280 px). */
const audioSettings: DesktopPanelDefinition = {
  id: "panel-audio-settings",
  title: "Sound settings",
  family: "audio",
  role: "popover",
  parent: "panel-audio",
  class: "audio-settings",
  width: 280,
  trigger: { nodeId: "panel-audio-gear", openStateKey: "audioSettingsOpen" },
  visibleWhen: { kind: "equals", key: "audioSettingsOpen", value: true },
  sections: [
    {
      id: "panel-audio-settings-body",
      kind: "plain",
      elements: [
        {
          kind: "section-header",
          id: "panel-audio-settings-header",
          title: "Settings",
        },
        {
          kind: "switch",
          id: "panel-audio-settings-media",
          label: "Bar media widget",
          subtitle: "Show the now-playing strip in the top bar.",
          value: true,
        },
      ],
    },
  ],
}

/** The Wi-Fi popup's speed-test settings popover. */
const wifiSpeedtest: DesktopPanelDefinition = {
  id: "panel-wifi-speedtest",
  title: "Speed test settings",
  family: "wifi",
  role: "popover",
  parent: "panel-wifi-popup",
  class: "wifi-panel",
  width: 280,
  trigger: { nodeId: "panel-wifi-popup-gear", openStateKey: "wifiSpeedtestOpen" },
  header: { title: "Speed test", back: false },
  sections: [
    {
      id: "panel-wifi-speedtest-body",
      kind: "plain",
      elements: [
        {
          kind: "switch",
          id: "panel-wifi-speedtest-on-connect",
          label: "Auto-run on connect",
          value: true,
        },
        {
          kind: "switch",
          id: "panel-wifi-speedtest-notify",
          label: "Notify on each test",
          subtitle: "A card per run, in the notification stack",
          value: false,
        },
        {
          kind: "segmented",
          id: "panel-wifi-speedtest-interval",
          variant: "chip",
          label: "Interval",
          options: [
            { id: "5m", label: "5m" },
            { id: "15m", label: "15m", active: true },
            { id: "30m", label: "30m" },
            { id: "off", label: "Off" },
          ],
        },
        {
          kind: "button",
          id: "panel-wifi-speedtest-run",
          label: "Run now",
          style: "primary",
        },
      ],
    },
  ],
}

/**
 * Every bar-owned panel, in the order the bar's inventory lists them. The
 * power menu, the capture/recording popover and the launcher apps are NOT
 * panels (external overlays/apps) and are deliberately absent.
 */
export const DESKTOP_PANELS_FIXTURE: readonly DesktopPanelDefinition[] = [
  settingsPanel,
  settingsWifiPage,
  settingsBluetoothPage,
  wifiPopup,
  bluetoothPopup,
  batteryPopup,
  audioPanel,
  trayPopup,
  audioSettings,
  wifiSpeedtest,
]

/** The state snapshot the panel conditions resolve against. */
export const DESKTOP_PANELS_STATE = {
  settingsOpen: true,
  wifiOpen: false,
  bluetoothOpen: false,
  batteryOpen: false,
  audioOpen: true,
  trayOpen: false,
  audioSettingsOpen: true,
  wifiSpeedtestOpen: false,
} as const
