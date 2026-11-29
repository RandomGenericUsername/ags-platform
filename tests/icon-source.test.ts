import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  explainIconSource,
  iconArtifactName,
  iconByStateKey,
  iconByVariant,
  iconVariantServes,
  resolveIconSource,
  type IconGroup,
  type IconProvider,
} from "../ports/icon-source.ts"
import { readIconGroup, readIconManifest } from "../ports/icon-manifest.ts"

function fixture(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
  )
}

const manifest = readIconManifest(fixture("icon-manifest-v2.json"))

function groupOf(name: string): IconGroup | null {
  const entry = manifest.groups[name]
  return entry === undefined ? null : readIconGroup(entry, name)
}

/**
 * The fixture-backed provider: the same decisions the real registry makes, with
 * the artifact directory swapped for a stable prefix. `resolve` answers a
 * FILE per (group, surface, variant) using the exported naming rule.
 */
const provider: IconProvider = {
  barMappings: (group) => {
    const entry = manifest.groups[group] as
      | { bar_mappings?: { states?: Record<string, string> } }
      | undefined
    const states = entry?.bar_mappings?.states
    return states ? { states } : null
  },
  group: groupOf,
  resolve: (group, surface, variant) => {
    const groupData = groupOf(group)
    if (!groupData) return null
    const variantEntry = groupData.variants.find((entry) => entry.name === variant)
    if (!variantEntry) return null
    if (!iconVariantServes(groupData, variantEntry, surface)) return null
    return {
      kind: "file",
      path: `/state/dotfiles/current/icons/${iconArtifactName(groupData, variantEntry, surface)}`,
    }
  },
}

test("one surface-aware row serves the bar and the panel", () => {
  const bar = explainIconSource(
    provider,
    iconByStateKey<{ key: string }>("volume", "wallpaper", (s) => s.key),
    { key: "volume-medium" },
  )
  const panel = explainIconSource(
    provider,
    iconByStateKey<{ key: string }>("volume", "dark-glass", (s) => s.key),
    { key: "volume-medium" },
  )

  assert.equal(bar.ok, true)
  assert.equal(panel.ok, true)
  assert.deepEqual(bar.source, {
    kind: "file",
    path: "/state/dotfiles/current/icons/volume-medium@wallpaper.svg",
  })
  assert.deepEqual(panel.source, {
    kind: "file",
    path: "/state/dotfiles/current/icons/volume-medium@dark-glass.svg",
  })
})

test("a single-surface group keeps today's unprefixed artifact", () => {
  const resolution = explainIconSource(
    provider,
    iconByVariant<Record<string, never>>("wlogout", "wallpaper", () => "hibernate"),
    {},
  )

  assert.equal(resolution.ok, true)
  assert.deepEqual(resolution.source, {
    kind: "file",
    path: "/state/dotfiles/current/icons/hibernate.svg",
  })
})

test("a wrong-surface request blanks and cannot paint another surface", () => {
  // volume serves wallpaper and dark-glass, but never solid. Asking for the
  // solid surface must blank - not fall back to the wallpaper art or the ref.
  const ref = iconByStateKey<{ key: string }>("volume", "solid", (s) => s.key)
  const wrong = explainIconSource(
    provider,
    { ...ref, fallback: () => ({ kind: "name", name: "leak" }) },
    { key: "volume-medium" },
  )
  assert.equal(wrong.ok, false)
  assert.equal(wrong.source, null)
  if (!wrong.ok) assert.equal(wrong.reason, "wrong-surface")

  // Even a provider that would answer a file for ANY surface cannot leak one:
  // the chain validates the surface before it asks the provider.
  const leaky: IconProvider = {
    barMappings: () => null,
    group: () => ({
      surface: "wallpaper",
      serves: ["wallpaper"],
      variants: [{ name: "medium", output: "volume-medium.svg" }],
    }),
    resolve: () => ({ kind: "file", path: "/state/icons/volume-medium.svg" }),
  }
  const leaked = resolveIconSource(
    leaky,
    iconByVariant<Record<string, never>>("volume", "dark-glass", () => "medium"),
    {},
  )
  assert.equal(leaked, null)
})

test("the chain goes state key -> bar_mappings.states -> variant -> artifact", () => {
  // `volume-medium` is a STATE KEY; the variant is `medium`, whose stem is
  // `volume-medium.svg`, so the state key never needs to equal the artifact.
  const resolution = explainIconSource(
    provider,
    iconByStateKey<{ key: string }>("volume", "wallpaper", (s) => s.key),
    { key: "volume-medium" },
  )
  assert.equal(resolution.ok, true)
  assert.equal(resolution.key, "volume-medium")
  assert.deepEqual(resolution.source, {
    kind: "file",
    path: "/state/dotfiles/current/icons/volume-medium@wallpaper.svg",
  })
})

test("a variant pinned to another surface only serves that surface", () => {
  const solid = explainIconSource(
    provider,
    iconByVariant<Record<string, never>>(
      "power-menu",
      "solid",
      () => "power-menu-modern-with-background",
    ),
    {},
  )
  assert.equal(solid.ok, true)
  assert.deepEqual(solid.source, {
    kind: "file",
    path: "/state/dotfiles/current/icons/power-menu-modern-with-background@solid.svg",
  })

  // The group serves wallpaper too, but this row paints its own solid container:
  // asking for the wallpaper ink is a wrong-surface blank.
  const wallpaper = explainIconSource(
    provider,
    iconByVariant<Record<string, never>>(
      "power-menu",
      "wallpaper",
      () => "power-menu-modern-with-background",
    ),
    {},
  )
  assert.equal(wallpaper.ok, false)
  if (!wallpaper.ok) assert.equal(wallpaper.reason, "wrong-surface")

  // The group's default surface row is the only wallpaper variant.
  const defaultRow = explainIconSource(
    provider,
    iconByVariant<Record<string, never>>(
      "power-menu",
      "wallpaper",
      () => "power-menu-default",
    ),
    {},
  )
  assert.equal(defaultRow.ok, true)
})

test("an unknown group or variant still uses the ref fallback", () => {
  const name = () => ({ kind: "name", name: "network-wireless-symbolic" }) as const
  const unknownGroup = explainIconSource(
    provider,
    {
      ...iconByStateKey<Record<string, never>>("network", "wallpaper", () => "wifi-full"),
      fallback: name,
    },
    {},
  )
  assert.equal(unknownGroup.ok, true)
  assert.deepEqual(unknownGroup.source, name())

  const unknownVariant = explainIconSource(
    provider,
    {
      ...iconByVariant<Record<string, never>>("wlogout", "wallpaper", () => "hibernate-alias"),
      fallback: name,
    },
    {},
  )
  assert.equal(unknownVariant.ok, true)
  assert.deepEqual(unknownVariant.source, name())
})

test("no state key blanks without consulting the fallback", () => {
  const resolution = explainIconSource(
    provider,
    {
      ...iconByStateKey<{ key: string }>("volume", "wallpaper", (s) => s.key),
      fallback: () => ({ kind: "name", name: "leak" }),
    },
    { key: "" },
  )
  assert.equal(resolution.ok, false)
  if (!resolution.ok) assert.equal(resolution.reason, "no-state-key")
})

test("an artifact stem that already carries the surface suffix is not suffixed twice", () => {
  const group: IconGroup = {
    surface: "wallpaper",
    serves: ["wallpaper", "dark-glass"],
    variants: [{ name: "medium", output: "volume-medium@wallpaper.svg" }],
  }
  assert.equal(
    iconArtifactName(group, group.variants[0], "wallpaper"),
    "volume-medium@wallpaper.svg",
  )
})
