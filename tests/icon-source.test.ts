import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  explainIconSource,
  iconArtifactName,
  iconByStateKey,
  iconByVariant,
  iconStyleForSurface,
  iconVariantServes,
  resolveIconSource,
  type IconGroup,
  type IconProvider,
  type IconSurface,
} from "../ports/icon-source.ts"
import { readIconGroup, readIconManifest } from "../ports/icon-manifest.ts"

function fixture(name: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
  )
}

const manifest = readIconManifest(fixture("icon-manifest-v2.json"))

/**
 * A manifest-backed provider: the same decisions the real registry makes, with
 * the artifact directory swapped for a stable prefix. `resolve` answers a FILE
 * per (group, surface, variant) using the exported naming rule. Parameterised
 * so the fixture scenarios and the SHIPPED manifest run through one provider.
 */
function providerFor(groups: Readonly<Record<string, unknown>>): IconProvider {
  const groupOf = (name: string): IconGroup | null => {
    const entry = groups[name]
    return entry === undefined ? null : readIconGroup(entry, name)
  }
  return {
    barMappings: (group) => {
      const entry = groups[group] as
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
}

const provider = providerFor(manifest.groups)

/** The artifact this repo ships: the v1.2.0 projection the registry imports. */
const shipped = readIconManifest(
  JSON.parse(
    readFileSync(new URL("../icons.json", import.meta.url), "utf8"),
  ),
)
const shippedProvider = providerFor(shipped.groups)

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

test("bluetooth renders its rune on wallpaper and its badge on dark-glass", () => {
  // The corpus regrouped bluetooth into ONE category with two styles and
  // `surface_styles: {wallpaper: rune, dark-glass: badge}`. The state table is
  // unchanged (it still names the rune rows), so the surface does the picking.
  const ref = (surface: IconSurface) =>
    iconByStateKey<{ key: string }>("bluetooth", surface, (s) => s.key)

  const cases: readonly (readonly [string, string, string])[] = [
    ["bluetooth-on", "bluetooth-on@wallpaper.svg", "bluetooth-on-badge@dark-glass.svg"],
    ["bluetooth-off", "bluetooth-off@wallpaper.svg", "bluetooth-off-badge@dark-glass.svg"],
  ]
  for (const [key, barArtifact, panelArtifact] of cases) {
    const bar = explainIconSource(shippedProvider, ref("wallpaper"), { key })
    const panel = explainIconSource(shippedProvider, ref("dark-glass"), { key })
    assert.equal(bar.ok, true, `${key} on wallpaper`)
    assert.deepEqual(bar.source, {
      kind: "file",
      path: `/state/dotfiles/current/icons/${barArtifact}`,
    })
    assert.equal(panel.ok, true, `${key} on dark-glass`)
    assert.deepEqual(panel.source, {
      kind: "file",
      path: `/state/dotfiles/current/icons/${panelArtifact}`,
    })
    assert.equal(panel.key, key)
  }

  const bluetooth = readIconGroup(shipped.groups["bluetooth"], "bluetooth")
  assert.deepEqual(bluetooth.styles, ["rune", "badge"])
  assert.equal(iconStyleForSurface(bluetooth, "wallpaper"), "rune")
  assert.equal(iconStyleForSurface(bluetooth, "dark-glass"), "badge")
  // A served surface the map does not mention takes the default style.
  assert.equal(iconStyleForSurface(bluetooth, "solid"), "rune")

  // A wrong surface still blanks loudly on the style-selected row.
  const wrong = explainIconSource(
    shippedProvider,
    { ...ref("solid"), fallback: () => ({ kind: "name", name: "leak" }) },
    { key: "bluetooth-on" },
  )
  assert.equal(wrong.ok, false)
  if (!wrong.ok) assert.equal(wrong.reason, "wrong-surface")
})

test("v1.5.0's multi-surface families resolve on both surfaces", () => {
  // The family corpus makes the bar-painted glyphs legal on the wallpaper as
  // well as the dark-glass panel. The bundled manifest is the pre-converge
  // fallback: a stale projection would blank one side of every pair.
  const cases: readonly (readonly [string, string, string])[] = [
    ["battery", "battery-50", "battery-50"],
    ["brightness", "default", "brightness"],
    ["media", "play", "media-transport-play"],
    ["microphone", "mic-on", "microphone-mic-on"],
    ["settings", "default", "status-bar-settings"],
    ["volume", "medium", "volume-medium"],
  ]
  for (const [group, row, stem] of cases) {
    const data = readIconGroup(shipped.groups[group], group)
    assert.deepEqual(data.serves, ["wallpaper", "dark-glass"], `${group} serves`)
    for (const surface of ["wallpaper", "dark-glass"] as const) {
      const resolution = explainIconSource(
        shippedProvider,
        iconByVariant<Record<string, never>>(group, surface, () => row),
        {},
      )
      assert.equal(resolution.ok, true, `${group} ${row} on ${surface}`)
      assert.deepEqual(resolution.source, {
        kind: "file",
        path: `/state/dotfiles/current/icons/${stem}@${surface}.svg`,
      })
    }
    // solid is still nobody's surface: the addition never widens the group.
    const solid = explainIconSource(
      shippedProvider,
      iconByVariant<Record<string, never>>(group, "solid", () => row),
      {},
    )
    assert.equal(solid.ok, false)
    if (!solid.ok) assert.equal(solid.reason, "wrong-surface")
  }

  // power-menu is the multi-surface family that draws on solid instead.
  const powerMenu = readIconGroup(shipped.groups["power-menu"], "power-menu")
  assert.deepEqual(powerMenu.serves, ["wallpaper", "solid"])
})

test("a direct variant ref also takes the surface's style", () => {
  // `iconByVariant` names a ROW; on a styled group that row's state is still
  // rendered in the style the surface selects (same pair, different drawing).
  const panel = explainIconSource(
    shippedProvider,
    iconByVariant<Record<string, never>>("bluetooth", "dark-glass", () => "bluetooth-on"),
    {},
  )
  assert.equal(panel.ok, true)
  assert.deepEqual(panel.source, {
    kind: "file",
    path: "/state/dotfiles/current/icons/bluetooth-on-badge@dark-glass.svg",
  })
})

test("a styled group without surface_styles resolves styles[0]", () => {
  // `media` declares [bare, filled] but no surface map, so every surface
  // renders the bare style - the filled drawing is never inferred.
  const media = readIconGroup(shipped.groups["media"], "media")
  assert.deepEqual(media.styles, ["bare", "filled"])
  assert.equal(media.surface_styles, undefined)
  assert.equal(iconStyleForSurface(media, "wallpaper"), "bare")
  assert.equal(iconStyleForSurface(media, "dark-glass"), "bare")

  const resolution = explainIconSource(
    shippedProvider,
    iconByVariant<Record<string, never>>("media", "wallpaper", () => "play"),
    {},
  )
  assert.equal(resolution.ok, true)
  assert.deepEqual(resolution.source, {
    kind: "file",
    path: "/state/dotfiles/current/icons/media-transport-play@wallpaper.svg",
  })

  // The filled panel row still exists, but only an explicit style finds it.
  const filled = media.variants.find(
    (variant) => variant.name === "play-filled",
  )
  assert.equal(filled?.state, "play")
  assert.equal(filled?.style, "filled")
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
