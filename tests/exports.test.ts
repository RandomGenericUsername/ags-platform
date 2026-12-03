import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, resolve } from "node:path"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as {
  name: string
  exports: Record<string, string>
}

test("the package boundary declares the entry point and subpaths", () => {
  assert.equal(pkg.name, "ags-platform")
  assert.deepEqual(Object.keys(pkg.exports).sort(), [
    ".",
    "./adapters/*",
    "./adapters/consumer-runtime",
    "./adapters/icon-runtime",
    "./conformance/*",
    "./kit/*",
    "./kit/desktop/panels",
    "./kit/desktop/panels/*",
    "./kit/desktop/render",
    "./kit/desktop/style.css",
    "./ports/*",
    "./ports/consumer-manifest",
    "./ports/consumer-runtime",
  ])
})

test("every declared export resolves to a file in the package", () => {
  const samples: Record<string, string> = {
    ".": "",
    "./ports/*": "event-client",
    "./ports/consumer-manifest": "consumer-manifest",
    "./ports/consumer-runtime": "consumer-runtime",
    "./adapters/*": "icon",
    "./adapters/consumer-runtime": "consumer-runtime",
    "./adapters/icon-runtime": "icon-runtime",
    "./conformance/*": "app-conformance",
    "./kit/*": "desktop/descriptor",
    "./kit/desktop/render": "desktop/render",
    "./kit/desktop/panels": "desktop/panels/index",
    "./kit/desktop/panels/*": "render",
    "./kit/desktop/style.css": "desktop/style.css",
  }
  for (const [key, target] of Object.entries(pkg.exports)) {
    const sample = samples[key]
    assert.notEqual(sample, undefined, `no sample for ${key}`)
    const file = resolve(root, target.replace("*", sample))
    assert.ok(existsSync(file), `${key} -> ${file} does not exist`)
  }
})
