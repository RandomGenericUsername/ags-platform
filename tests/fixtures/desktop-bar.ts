/**
 * The workbench's fixture descriptor (REQ-022).
 *
 * This is the real bar/panel layout expressed with the platform descriptor: the
 * bar's workspaces + clock + battery/network/volume/bluetooth/mic/power slots +
 * the settings opener, and the Connectivity panel's rows plus the Sound row.
 * It is JSON-serialisable on purpose — the round-trip test parses a JSON copy
 * through the platform validator, and the same value is rendered through the
 * platform components with `inert: true`.
 */

import type { DesktopBarDescriptor } from "../../kit/desktop/descriptor.ts"
import type { IconSource } from "../../ports/icon-source.ts"
import type { DesktopIconResolver } from "../../kit/desktop/views.ts"
import {
  DESKTOP_PANELS_FIXTURE,
  DESKTOP_PANELS_STATE,
} from "./desktop-panels.ts"

export const DESKTOP_BAR_FIXTURE: DesktopBarDescriptor = {
  schemaVersion: 1,
  state: {
    recording: true,
    batteryPresent: true,
    wireless: true,
    ...DESKTOP_PANELS_STATE,
  },
  panels: DESKTOP_PANELS_FIXTURE,
  sections: {
    start: [
      {
        kind: "workspaces",
        id: "workspaces",
        count: 4,
        active: 1,
      },
    ],
    center: [
      {
        kind: "clock",
        id: "clock",
        date: "2026-11-30",
        time: "20:14",
      },
    ],
    end: [
      {
        kind: "icon",
        id: "battery",
        group: "battery",
        surface: "wallpaper",
        stateKey: "discharging-75",
        tooltip: "Battery",
        visibleWhen: { kind: "equals", key: "batteryPresent", value: true },
      },
      {
        kind: "icon",
        id: "network",
        group: "network",
        surface: "wallpaper",
        stateKey: "wifi-full",
        tooltip: "Wi-Fi",
        visibleWhen: { kind: "equals", key: "wireless", value: true },
      },
      {
        kind: "audio",
        id: "volume",
        group: "volume",
        surface: "wallpaper",
        stateKey: "volume-medium",
        value: 62,
        muted: false,
        tooltip: "Audio",
      },
      {
        kind: "icon",
        id: "bluetooth",
        group: "bluetooth",
        surface: "wallpaper",
        stateKey: "bluetooth-on",
        tooltip: "Bluetooth",
      },
      {
        kind: "icon",
        id: "microphone",
        group: "microphone",
        surface: "wallpaper",
        stateKey: "microphone-mic-on",
        tooltip: "Microphone",
        visibleWhen: { kind: "equals", key: "recording", value: true },
      },
      {
        kind: "icon",
        id: "power-menu",
        group: "power-menu",
        surface: "wallpaper",
        stateKey: "default",
        tooltip: "Power",
      },
      {
        kind: "panel-opener",
        id: "panel-opener",
        group: "settings",
        surface: "wallpaper",
        stateKey: "default",
        tooltip: "Settings",
      },
    ],
  },
  panel: {
    id: "connectivity",
    title: "Connectivity",
    rows: [
      {
        kind: "row",
        id: "panel-bluetooth",
        group: "bluetooth",
        surface: "dark-glass",
        stateKey: "bluetooth-on",
        title: "Bluetooth",
        subtitle: "Garuda Buds - connected",
        chevron: true,
      },
      {
        kind: "row",
        id: "panel-network",
        group: "network",
        surface: "dark-glass",
        stateKey: "wifi-full",
        title: "Wi-Fi",
        subtitle: "garuda-5G - strong",
        chevron: true,
      },
      {
        kind: "row",
        id: "panel-battery",
        group: "battery",
        surface: "dark-glass",
        stateKey: "discharging-75",
        title: "Battery",
        subtitle: "75% - 3 h 10 m left",
        chevron: true,
      },
      {
        kind: "audio",
        id: "panel-sound",
        group: "volume",
        surface: "dark-glass",
        stateKey: "volume-medium",
        title: "Sound",
        subtitle: "62%",
        value: 62,
        muted: false,
      },
    ],
  },
}

/** A deterministic resolver: the name encodes the slot address. */
export const fixtureIcons: DesktopIconResolver = (group, surface, stateKey): IconSource => ({
  kind: "name",
  name: `${group}/${stateKey}@${surface}`,
})
