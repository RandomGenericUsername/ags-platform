import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  loadRuntimeConsumerManifest,
} from "../ports/consumer-runtime.ts"
import {
  ConsumerManifestError,
  readConsumerManifest,
} from "../ports/consumer-manifest.ts"

/** A minimal valid consumer manifest, with a label so runtime/bundled differ. */
function manifest(label = "Sound panel", overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    id: "bar",
    slots: [
      {
        id: "bar-audio",
        group: "volume",
        surface: "wallpaper",
        state: "volumeStateKey",
      },
    ],
    panels: [
      {
        id: "panel-audio",
        label,
        trigger: { slot: "bar-audio", open: "audioOpen" },
        elements: [
          { kind: "section-header", id: "panel-audio-header", text: "Output" },
        ],
      },
    ],
    ...overrides,
  }
}

test("a valid runtime manifest is preferred over the bundled copy", () => {
  const loaded = loadRuntimeConsumerManifest(
    manifest("Runtime sound"),
    manifest("Bundled sound"),
    "bar",
  )
  assert.equal(loaded.source, "runtime")
  assert.equal(loaded.issue, undefined)
  assert.equal(loaded.manifest.id, "bar")
  assert.equal(loaded.manifest.panels[0].label, "Runtime sound")
})

test("a missing runtime manifest falls back to the validated bundled copy", () => {
  const bundled = manifest("Bundled sound")
  const loaded = loadRuntimeConsumerManifest(undefined, bundled, "bar")
  assert.equal(loaded.source, "bundled")
  assert.match(loaded.issue ?? "", /missing/)
  assert.deepEqual(loaded.manifest, readConsumerManifest(bundled))
  assert.equal(loaded.manifest.panels[0].label, "Bundled sound")
})

test("an invalid runtime manifest falls back with an issue, never throws", () => {
  const bundled = manifest("Bundled sound")
  for (const data of [{ version: 99 }, null, {}, "not a manifest"]) {
    const loaded = loadRuntimeConsumerManifest(data, bundled, "bar")
    assert.equal(loaded.source, "bundled")
    assert.match(loaded.issue ?? "", /runtime manifest is invalid/)
    assert.equal(loaded.manifest.panels[0].label, "Bundled sound")
  }
})

test("a runtime id mismatch falls back to the bundled manifest", () => {
  const loaded = loadRuntimeConsumerManifest(
    manifest("Runtime sound", { id: "capture-tool" }),
    manifest("Bundled sound"),
    "bar",
  )
  assert.equal(loaded.source, "bundled")
  assert.match(loaded.issue ?? "", /does not match/)
  assert.equal(loaded.manifest.id, "bar")
})

test("the bundled manifest must match the requested id", () => {
  assert.throws(
    () =>
      loadRuntimeConsumerManifest(
        undefined,
        manifest("Bundled sound", { id: "capture-tool" }),
        "bar",
      ),
    (error: unknown) =>
      error instanceof ConsumerManifestError &&
      /does not match/.test(error.message),
  )
})

test("a broken bundled manifest is a hard error when it is needed", () => {
  assert.throws(
    () => loadRuntimeConsumerManifest(undefined, { version: 1 }),
    ConsumerManifestError,
  )
  assert.throws(
    () => loadRuntimeConsumerManifest({ version: 1 }, { version: 1 }),
    ConsumerManifestError,
  )
})

test("a valid runtime manifest never validates the unused bundled copy", () => {
  const loaded = loadRuntimeConsumerManifest(manifest(), null, "bar")
  assert.equal(loaded.source, "runtime")
  assert.equal(loaded.manifest.id, "bar")
})

test("without an id the manifest's own id is authoritative", () => {
  const loaded = loadRuntimeConsumerManifest(manifest("Runtime sound"), null)
  assert.equal(loaded.source, "runtime")
  assert.equal(loaded.manifest.id, "bar")
})

test("the pure module imports no gi:// or ags/", () => {
  const source = readFileSync(
    new URL("../ports/consumer-runtime.ts", import.meta.url),
    "utf8",
  )
  assert.doesNotMatch(source, /from\s+["']gi:/)
  assert.doesNotMatch(source, /from\s+["']ags\//)
  assert.match(source, /from ["']\.\/consumer-manifest\.ts["']/)
})
