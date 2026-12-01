/**
 * The consumer icon-usage declaration (spine AD-16/AD-21; REQ-152).
 *
 * The corpus manifest (`icons.json` groups) says what art exists. It does not
 * say WHICH app paints a group, on which surface, or which panel a category is
 * opened from. Before this contract every app re-declared that in source
 * (`iconByStateKey("battery", "wallpaper", …)` scattered across widgets), the
 * runtime could not check a call site, and the icon workbench could only guess
 * a tree from whatever the bar emitted.
 *
 * A consumer declares its usage ONCE, versioned `1`, JSON/YAML-serialisable:
 *
 *   {
 *     "version": 1,
 *     "id": "bar",
 *     "surfaces": ["wallpaper", "dark-glass"],
 *     "groups": ["battery", "volume", …],          // the flat, complete list
 *     "categories": [
 *       { "label": "Bar", "context": "bar", "groups": ["battery", …] },
 *       { "label": "Panels", "context": "panel", "opens_from": ["settings"],
 *         "groups": ["settings-panel", …] }
 *     ]
 *   }
 *
 * `context` is the surface role the category is painted in, not a second place
 * to say `surface`: `ICON_SURFACE_FOR_CONTEXT` is the ONE mapping from a skin
 * surface role to the icon surface whose ink is baked into the artifact. That
 * is what makes the per-category lint honest — a group in a `panel` category
 * must declare `dark-glass` in its `serves`, and a `bar` category must use
 * `wallpaper`, because those are the surfaces the contexts resolve to.
 *
 * `opens_from` names the consumer-local control ids that open a panel/overlay
 * category. It is metadata for the workbench tree (and a guard: only a
 * non-`bar` context may open from another control); the platform never invents
 * those ids.
 *
 * The flat `groups` list and the category union are cross-checked, and every
 * category group must be declared by the manifest and serve the category's
 * surface. One owner per fact: the id is the map key, the surface is the
 * context, and the usage is the category.
 *
 * PURE: no `gi://*`, no `ags/*`.
 */
import {
  ICON_SURFACES,
  iconGroupSurfaces,
  isIconSurface,
  type IconGroup,
  type IconSurface,
} from "./icon-source.ts"

/** The declaration version this contract implements. */
export const ICON_CONSUMER_VERSION = 1

/**
 * The contexts a category can be painted in. `bar` is the one platform context
 * the skin does not paint (the bar band sits on the wallpaper); the rest are
 * the skin's surface roles plus `overlay` (a transient, self-painted surface).
 */
export const ICON_CONTEXTS = [
  "bar",
  "window",
  "panel",
  "card",
  "cell",
  "control",
  "pill",
  "overlay",
] as const

export type IconContext = (typeof ICON_CONTEXTS)[number]

/** The skin surface roles (the contexts that resolve to a skin `surface.*`). */
export const SKIN_SURFACE_ROLES = [
  "window",
  "panel",
  "card",
  "cell",
  "control",
  "pill",
  "overlay",
] as const

export type SkinSurfaceRole = (typeof SKIN_SURFACE_ROLES)[number]

/**
 * THE surface contract link: the icon surface whose ink is correct for a
 * context.
 *
 * - `bar` -> `wallpaper`: the band is transparent over the wallpaper, so the
 *   runtime computes max-contrast ink against the wallpaper band.
 * - `window`/`panel`/`card`/`cell`/`control`/`pill` -> `dark-glass`: the skin
 *   paints a glass sheet and the icon rides the `on_surface` ink family.
 * - `overlay` -> `solid`: a transient overlay paints its own opaque container,
 *   the one context that is not the glass sheet.
 */
export const ICON_SURFACE_FOR_CONTEXT: Readonly<Record<IconContext, IconSurface>> =
  Object.freeze({
    bar: "wallpaper",
    window: "dark-glass",
    panel: "dark-glass",
    card: "dark-glass",
    cell: "dark-glass",
    control: "dark-glass",
    pill: "dark-glass",
    overlay: "solid",
  })

/** Whether `value` is one of the declared contexts. */
export function isIconContext(value: unknown): value is IconContext {
  return (
    typeof value === "string" &&
    (ICON_CONTEXTS as readonly string[]).includes(value)
  )
}

/** The icon surface a context paints: the one derivation (no per-category surface). */
export function iconSurfaceForContext(context: IconContext): IconSurface {
  return ICON_SURFACE_FOR_CONTEXT[context]
}

/** One category of icon usage inside a consumer. */
export interface IconConsumerCategory {
  /** Human label ("Bar", "Settings panel", …); unique per consumer. */
  readonly label: string
  /** The surface role the category is painted in; selects the icon surface. */
  readonly context: IconContext
  /** The manifest groups this category paints. */
  readonly groups: readonly string[]
  /**
   * The consumer-local control ids that open this category. Only a non-`bar`
   * context may be opened from another control.
   */
  readonly opens_from?: readonly string[]
}

/** One app's complete icon-usage declaration. */
export interface IconConsumerDeclaration {
  /** The declaration version (`1`). */
  readonly version: typeof ICON_CONSUMER_VERSION
  /** The consumer id; equal to the `icons.json.consumers` map key. */
  readonly id: string
  /** Every surface the consumer paints (the union of its category surfaces). */
  readonly surfaces: readonly IconSurface[]
  /** Every group the consumer paints across all categories (the flat union). */
  readonly groups: readonly string[]
  /** The consumer's categories, in display order. */
  readonly categories: readonly IconConsumerCategory[]
}

/** One surface-lint issue: a consumer/category/group fact that contradicts. */
export interface IconConsumerIssue {
  readonly consumer: string
  readonly category: string
  readonly group: string
  readonly message: string
}

/** A malformed consumer declaration. Named so a catch can tell it from a bug. */
export class IconConsumerError extends Error {
  readonly consumer: string | null

  constructor(message: string, consumer: string | null = null) {
    super(message)
    this.name = "IconConsumerError"
    this.consumer = consumer
  }
}

//: Consumer ids are kebab-case slugs ("bar", "capture-tool").
const CONSUMER_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readNonEmptyString(value: unknown, where: string, consumer: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new IconConsumerError(
      `${where} must be a non-empty string, got ${JSON.stringify(value)}`,
      consumer,
    )
  }
  return value
}

function readStringList(
  value: unknown,
  where: string,
  consumer: string,
): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new IconConsumerError(
      `${where} must be a non-empty array of non-empty strings`,
      consumer,
    )
  }
  const entries: string[] = []
  for (const entry of value) {
    const text = readNonEmptyString(entry, `${where} entry`, consumer)
    if (entries.includes(text)) {
      throw new IconConsumerError(
        `${where} lists ${JSON.stringify(text)} twice`,
        consumer,
      )
    }
    entries.push(text)
  }
  return entries
}

function readSurfaces(value: unknown, consumer: string): IconSurface[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new IconConsumerError(
      `consumer "${consumer}": "surfaces" must be a non-empty array of surfaces`,
      consumer,
    )
  }
  const surfaces: IconSurface[] = []
  for (const entry of value) {
    if (!isIconSurface(entry)) {
      throw new IconConsumerError(
        `consumer "${consumer}": "surfaces" names ${JSON.stringify(entry)}, not one of ${ICON_SURFACES.join(", ")}`,
        consumer,
      )
    }
    if (surfaces.includes(entry)) {
      throw new IconConsumerError(
        `consumer "${consumer}": "surfaces" lists ${entry} twice`,
        consumer,
      )
    }
    surfaces.push(entry)
  }
  return surfaces
}

function readCategory(
  value: unknown,
  consumer: string,
  labels: Set<string>,
): IconConsumerCategory {
  if (!isRecord(value)) {
    throw new IconConsumerError(
      `consumer "${consumer}": a category must be an object`,
      consumer,
    )
  }

  const label = readNonEmptyString(
    value.label,
    `consumer "${consumer}": category "label"`,
    consumer,
  )
  if (labels.has(label)) {
    throw new IconConsumerError(
      `consumer "${consumer}": category label ${JSON.stringify(label)} is declared twice`,
      consumer,
    )
  }
  labels.add(label)

  const context = value.context
  if (!isIconContext(context)) {
    throw new IconConsumerError(
      `consumer "${consumer}": category ${JSON.stringify(label)} context is ${context === undefined ? "missing" : JSON.stringify(context)}, expected one of ${ICON_CONTEXTS.join(", ")}`,
      consumer,
    )
  }

  const groups = readStringList(
    value.groups,
    `consumer "${consumer}": category ${JSON.stringify(label)} "groups"`,
    consumer,
  )

  let opensFrom: string[] | undefined
  if (value.opens_from !== undefined) {
    if (context === "bar") {
      throw new IconConsumerError(
        `consumer "${consumer}": category ${JSON.stringify(label)} is a "bar" category and cannot declare "opens_from"; a bar category is painted directly, not opened`,
        consumer,
      )
    }
    opensFrom = readStringList(
      value.opens_from,
      `consumer "${consumer}": category ${JSON.stringify(label)} "opens_from"`,
      consumer,
    )
  }

  return {
    label,
    context,
    groups,
    ...(opensFrom === undefined ? {} : { opens_from: opensFrom }),
  }
}

/**
 * Validate and type one consumer declaration.
 *
 * `id` is the expected consumer id (the `icons.json.consumers` key). A
 * standalone declaration file passes its own `id`; the manifest gate passes
 * the map key so a declaration cannot answer for another consumer.
 *
 * Throws `IconConsumerError` naming the consumer on any violation.
 */
export function readIconConsumerDeclaration(
  value: unknown,
  id?: string,
): IconConsumerDeclaration {
  if (!isRecord(value)) {
    throw new IconConsumerError(
      `icons consumer ${id === undefined ? "declaration" : JSON.stringify(id)} must be an object`,
      id ?? null,
    )
  }

  const version = value.version
  if (version !== ICON_CONSUMER_VERSION) {
    const where =
      id === undefined ? "icons consumer declaration" : `consumer "${id}"`
    throw new IconConsumerError(
      `${where} version ${JSON.stringify(version)} is not supported: this contract implements version ${ICON_CONSUMER_VERSION}`,
      id ?? null,
    )
  }

  const consumer = readNonEmptyString(
    value.id,
    "consumer \"id\"",
    id ?? "",
  )
  if (!CONSUMER_ID.test(consumer)) {
    throw new IconConsumerError(
      `consumer id ${JSON.stringify(consumer)} is not a kebab-case slug`,
      consumer,
    )
  }
  if (id !== undefined && consumer !== id) {
    throw new IconConsumerError(
      `consumer ${JSON.stringify(id)} declares id ${JSON.stringify(consumer)}; the map key and the declaration id must agree`,
      id,
    )
  }

  const surfaces = readSurfaces(value.surfaces, consumer)
  const groups = readStringList(
    value.groups,
    `consumer "${consumer}": "groups"`,
    consumer,
  )

  if (!Array.isArray(value.categories) || value.categories.length === 0) {
    throw new IconConsumerError(
      `consumer "${consumer}": "categories" must be a non-empty array`,
      consumer,
    )
  }
  const labels = new Set<string>()
  const categories = value.categories.map((entry) =>
    readCategory(entry, consumer, labels),
  )

  const claimed = new Set<string>()
  const usedSurfaces = new Set<IconSurface>()
  for (const category of categories) {
    const surface = iconSurfaceForContext(category.context)
    usedSurfaces.add(surface)

    for (const group of category.groups) {
      if (!groups.includes(group)) {
        throw new IconConsumerError(
          `consumer "${consumer}": category ${JSON.stringify(category.label)} uses group ${JSON.stringify(group)}, which is not in the consumer's flat "groups" list`,
          consumer,
        )
      }
      claimed.add(group)
    }

    if (!surfaces.includes(surface)) {
      throw new IconConsumerError(
        `consumer "${consumer}": category ${JSON.stringify(category.label)} is a "${category.context}" category (icon surface "${surface}"), which the consumer's "surfaces" [${surfaces.join(", ")}] does not declare`,
        consumer,
      )
    }
  }

  for (const group of groups) {
    if (!claimed.has(group)) {
      throw new IconConsumerError(
        `consumer "${consumer}": group ${JSON.stringify(group)} is in the flat "groups" list but no category uses it`,
        consumer,
      )
    }
  }

  for (const surface of surfaces) {
    if (!usedSurfaces.has(surface)) {
      throw new IconConsumerError(
        `consumer "${consumer}": "surfaces" declares ${surface} but no category paints it`,
        consumer,
      )
    }
  }

  return Object.freeze({
    version: ICON_CONSUMER_VERSION,
    id: consumer,
    surfaces: Object.freeze(surfaces) as readonly IconSurface[],
    groups: Object.freeze(groups) as readonly string[],
    categories: Object.freeze(
      categories.map((category) =>
        Object.freeze({
          ...category,
          groups: Object.freeze(category.groups) as readonly string[],
          ...(category.opens_from === undefined
            ? {}
            : { opens_from: Object.freeze(category.opens_from) as readonly string[] }),
        }),
      ),
    ) as readonly IconConsumerCategory[],
  })
}

type GroupLookup =
  | Readonly<Record<string, IconGroup>>
  | ReadonlyMap<string, IconGroup>

function lookupGroup(
  groups: GroupLookup,
  name: string,
): IconGroup | undefined {
  if (groups instanceof Map) return groups.get(name)
  return (groups as Readonly<Record<string, IconGroup>>)[name]
}

/**
 * The surface lint: every group a category paints must be a declared manifest
 * group that serves the category's derived surface.
 *
 * A wallpaper-only group in a `panel` category is the panel-context failure
 * this exists to catch: the runtime would bake wallpaper ink and the panel
 * would paint the wrong glyph. Returns every issue, in declaration order; an
 * empty array is a clean declaration.
 */
export function lintIconConsumer(
  declaration: IconConsumerDeclaration,
  groups: GroupLookup,
): readonly IconConsumerIssue[] {
  const issues: IconConsumerIssue[] = []
  for (const category of declaration.categories) {
    const surface = iconSurfaceForContext(category.context)
    for (const group of category.groups) {
      const entry = lookupGroup(groups, group)
      if (entry === undefined) {
        issues.push({
          consumer: declaration.id,
          category: category.label,
          group,
          message: `consumer "${declaration.id}": category ${JSON.stringify(category.label)} names group ${JSON.stringify(group)}, which the manifest does not declare`,
        })
        continue
      }
      const served = iconGroupSurfaces(entry)
      if (!served.includes(surface)) {
        issues.push({
          consumer: declaration.id,
          category: category.label,
          group,
          message: `consumer "${declaration.id}": category ${JSON.stringify(category.label)} is a "${category.context}" (icon surface "${surface}") but group "${group}" serves [${served.join(", ")}]`,
        })
      }
    }
  }
  return issues
}

/** Lint every consumer declaration in a manifest. */
export function lintIconConsumers(
  consumers: Readonly<Record<string, IconConsumerDeclaration>>,
  groups: GroupLookup,
): readonly IconConsumerIssue[] {
  const issues: IconConsumerIssue[] = []
  for (const declaration of Object.values(consumers)) {
    issues.push(...lintIconConsumer(declaration, groups))
  }
  return issues
}

/** Throw the first surface-lint issue as an `IconConsumerError`. */
export function assertIconConsumers(
  consumers: Readonly<Record<string, IconConsumerDeclaration>>,
  groups: GroupLookup,
): void {
  const [issue] = lintIconConsumers(consumers, groups)
  if (issue !== undefined) {
    throw new IconConsumerError(issue.message, issue.consumer)
  }
}

/**
 * Whether a consumer declares `(group, surface)` as a call site. This is the
 * read-only check an app/tool runs before resolving a ref; it answers the
 * declaration, not whether the artifact exists.
 */
export function iconConsumerAllows(
  declaration: IconConsumerDeclaration,
  group: string,
  surface: IconSurface,
): boolean {
  return declaration.categories.some(
    (category) =>
      iconSurfaceForContext(category.context) === surface &&
      category.groups.includes(group),
  )
}
