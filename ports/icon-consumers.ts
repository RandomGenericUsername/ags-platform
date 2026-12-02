/**
 * LEGACY: the consumer icon-usage declaration (spine AD-16/AD-21; REQ-152,
 * BUG-004).
 *
 * @deprecated The authored declaration is superseded by the per-app consumer
 * manifest in `./consumer-manifest.ts` (doc 118). This module stays for the
 * deployed bench and engine until the migration completes; new consumers use
 * `readConsumerManifest` and never bind icons through this list.
 *
 * The corpus manifest (`icons.json` groups) says what art exists. It does not
 * say WHICH app paints a group, on which surface, or which panel a category is
 * opened from. Before this contract every app re-declared that in source
 * (`iconByStateKey("battery", "wallpaper", …)` scattered across widgets), the
 * runtime could not check a call site, and the icon workbench could only guess
 * a tree from whatever the bar emitted.
 *
 * THE HOME IS TOOL-SIDE, NOT `icons.json`. A declaration lives beside the
 * consumer (one declaration per file, conventionally `icon-consumers.yaml` in
 * the consumer repo), and tools aggregate many with a list document. It is NOT
 * a section of `icons.json`: the engine enforces that an app tag's `icons.json`
 * byte-equals the pinned platform artifact (AD-37,
 * `roles/ags_apps_units/tasks/_verify_unit.yml` and
 * `roles/verify/tasks/_verify_standalone.yml`), so app-owned declarations there
 * would force a platform release for every declaration change and make every
 * app bundle data no app reads. `icons.json` stays the app-facing
 * `schema_major 2` corpus projection; the icon registry never reads this
 * module.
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
 *         "groups": ["settings-panel", …] },
 *       { "label": "Clipboard window", "context": "window", "surface": "solid",
 *         "groups": ["ui"] }
 *     ]
 *   }
 *
 * A tool that reads N declaration files reads a list document:
 *
 *   { "version": 1, "consumers": [ <declaration>, … ] }
 *
 * `readIconConsumerList` validates every declaration with the same reader and
 * refuses a duplicate consumer id; `lintIconConsumers` accepts the list or a
 * by-id map.
 *
 * `context` names WHAT KIND OF SLOT the category is (bar, window, panel, card,
 * cell, control, pill, overlay). It only supplies a DEFAULT surface:
 * `ICON_SURFACE_FOR_CONTEXT` maps a context to the icon surface whose ink is
 * usually baked into the artifact. The surface is WHERE the glyph is painted, a
 * property of the container, and the two are orthogonal: the corpus's `ui`
 * group is `solid` and is painted inside windows, while `wallpaper-progress` is
 * `dark-glass` in the same kind of window. A category may therefore declare
 * `surface` explicitly; the resolved surface is
 *
 *   category.surface ?? ICON_SURFACE_FOR_CONTEXT[category.context]
 *
 * and that ONE value drives the union cross-check and the per-category lint: a
 * group in a category must declare the resolved surface in its `serves` (a
 * `panel` defaults to `dark-glass`, a `bar` to `wallpaper`, unless overridden).
 * Declare `surface` when the container is not the default paint.
 *
 * `opens_from` names the consumer-local control ids that open a panel/overlay
 * category. It is metadata for the workbench tree (and a guard: only a
 * non-`bar` context may open from another control); the platform never invents
 * those ids.
 *
 * The flat `groups` list and the category union are cross-checked, and every
 * category group must be declared by the manifest and serve the category's
 * RESOLVED surface. One owner per fact: the declaration `id` is the consumer's
 * identity, the resolved category surface is where the glyph sits, and the
 * usage is the category.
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
 * THE surface contract link: the DEFAULT icon surface whose ink is correct for
 * a context. A category can override it with an explicit `surface` when its
 * container paints a different surface (see `iconConsumerCategorySurface`).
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

/** The DEFAULT icon surface a context paints; a category may override it. */
export function iconSurfaceForContext(context: IconContext): IconSurface {
  return ICON_SURFACE_FOR_CONTEXT[context]
}

/** One category of icon usage inside a consumer. */
export interface IconConsumerCategory {
  /** Human label ("Bar", "Settings panel", …); unique per consumer. */
  readonly label: string
  /** The kind of slot the category is; supplies the default surface. */
  readonly context: IconContext
  /**
   * The icon surface WHERE the glyph is painted. Optional: the context's
   * default (`ICON_SURFACE_FOR_CONTEXT`) applies when omitted. Declare it when
   * the container is not the default paint (e.g. the solid `ui` group in a
   * window).
   */
  readonly surface?: IconSurface
  /** The manifest groups this category paints. */
  readonly groups: readonly string[]
  /**
   * The consumer-local control ids that open this category. Only a non-`bar`
   * context may be opened from another control.
   */
  readonly opens_from?: readonly string[]
}

/**
 * The surface a category is painted on: its explicit `surface` when declared,
 * else the context default. This is the ONE resolved value the reader's
 * cross-checks, the lint and `iconConsumerAllows` use.
 */
export function iconConsumerCategorySurface(
  category: Pick<IconConsumerCategory, "context" | "surface">,
): IconSurface {
  return category.surface ?? iconSurfaceForContext(category.context)
}

/** One app's complete icon-usage declaration. */
export interface IconConsumerDeclaration {
  /** The declaration version (`1`). */
  readonly version: typeof ICON_CONSUMER_VERSION
  /** The consumer's own identity; a list document must not repeat it. */
  readonly id: string
  /** Every surface the consumer paints (the union of its RESOLVED category surfaces). */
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

  const surface = value.surface
  if (surface !== undefined && !isIconSurface(surface)) {
    throw new IconConsumerError(
      `consumer "${consumer}": category ${JSON.stringify(label)} surface is ${JSON.stringify(surface)}, not one of ${ICON_SURFACES.join(", ")}`,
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
    ...(surface === undefined ? {} : { surface }),
    groups,
    ...(opensFrom === undefined ? {} : { opens_from: opensFrom }),
  }
}

/**
 * Validate and type one consumer declaration file.
 *
 * `expectedId` is optional: a tool that knows the id from a file name (or a
 * registry key) passes it so a declaration cannot answer for another consumer;
 * a plain declaration file passes nothing and its own `id` is authoritative.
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
      `consumer ${JSON.stringify(id)} declares id ${JSON.stringify(consumer)}; the expected id and the declaration id must agree`,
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
    const surface = iconConsumerCategorySurface(category)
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

/** The list document a tool reads when it aggregates N declaration files. */
export interface IconConsumerList {
  /** The declaration-contract version the entries implement (`1`). */
  readonly version: typeof ICON_CONSUMER_VERSION
  /** Every declaration, in file order; ids are unique. */
  readonly consumers: readonly IconConsumerDeclaration[]
}

/**
 * Validate and type a consumer list document:
 *
 *   { "version": 1, "consumers": [ <declaration>, … ] }
 *
 * This is the one-call aggregate for a tool that reads N declaration files
 * (each file is `readIconConsumerDeclaration`). Every declaration passes the
 * same shape/cross-check rules, and a duplicate consumer id is refused: two
 * files cannot answer for the same consumer.
 */
export function readIconConsumerList(value: unknown): IconConsumerList {
  if (!isRecord(value)) {
    throw new IconConsumerError(
      "icons consumer list must be an object with \"version\" and \"consumers\"",
    )
  }
  if (value.version !== ICON_CONSUMER_VERSION) {
    throw new IconConsumerError(
      `icons consumer list version ${JSON.stringify(value.version)} is not supported: this contract implements version ${ICON_CONSUMER_VERSION}`,
    )
  }
  if (!Array.isArray(value.consumers) || value.consumers.length === 0) {
    throw new IconConsumerError(
      `icons consumer list "consumers" must be a non-empty array of declarations`,
    )
  }

  const consumers: IconConsumerDeclaration[] = []
  const ids = new Set<string>()
  for (const raw of value.consumers) {
    const declaration = readIconConsumerDeclaration(raw)
    if (ids.has(declaration.id)) {
      throw new IconConsumerError(
        `icons consumer list declares consumer ${JSON.stringify(declaration.id)} twice`,
        declaration.id,
      )
    }
    ids.add(declaration.id)
    consumers.push(declaration)
  }

  return Object.freeze({
    version: ICON_CONSUMER_VERSION,
    consumers: Object.freeze(consumers) as readonly IconConsumerDeclaration[],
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
 * group that serves the category's resolved surface (explicit `surface` wins
 * over the context default).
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
    const surface = iconConsumerCategorySurface(category)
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

/**
 * A set of declarations: the by-id map form or a bare list (e.g.
 * `readIconConsumerList(value).consumers`).
 */
export type IconConsumerCollection =
  | Readonly<Record<string, IconConsumerDeclaration>>
  | readonly IconConsumerDeclaration[]

function declarationsOf(
  consumers: IconConsumerCollection,
): readonly IconConsumerDeclaration[] {
  return Array.isArray(consumers)
    ? (consumers as readonly IconConsumerDeclaration[])
    : Object.values(
        consumers as Readonly<Record<string, IconConsumerDeclaration>>,
      )
}

/** Lint every declaration in a collection (all issues, declaration order). */
export function lintIconConsumers(
  consumers: IconConsumerCollection,
  groups: GroupLookup,
): readonly IconConsumerIssue[] {
  const issues: IconConsumerIssue[] = []
  for (const declaration of declarationsOf(consumers)) {
    issues.push(...lintIconConsumer(declaration, groups))
  }
  return issues
}

/** Throw the first surface-lint issue as an `IconConsumerError`. */
export function assertIconConsumers(
  consumers: IconConsumerCollection,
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
      iconConsumerCategorySurface(category) === surface &&
      category.groups.includes(group),
  )
}
