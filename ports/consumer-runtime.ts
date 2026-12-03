/**
 * The runtime consumer-manifest loader (REQ-155).
 *
 * The app-owned `icon-consumer.yaml` ships in the app tag and is the bundled,
 * always-available manifest. Provisioning ALSO writes the validated projection
 * to `<install>/icon-consumers/<id>.json` (`GLib.get_user_data_dir()`), and the
 * bench may write the same file to apply an edit live. The app therefore reads
 * the runtime projection FIRST and falls back to its bundled copy — the same
 * shape as the runtime icon source (REQ-153), but for the consumer STRUCTURE
 * rather than the corpus.
 *
 * This module is the PURE half: it takes already-parsed JSON values and
 * validates them with the one manifest reader. `adapters/consumer-runtime.ts`
 * is the GLib binding (path + read + parse + the one warning).
 *
 * FAILURE POLICY. A missing or invalid runtime manifest never throws and never
 * leaves the app without a manifest: the bundled copy is validated and returned
 * with an `issue` string explaining why the runtime copy was not used. A broken
 * BUNDLED manifest is a build/packaging bug — there is no second fallback — so
 * its validation error propagates to the caller.
 *
 * PURE: no `gi://*`, no `ags/*`.
 */
import {
  ConsumerManifestError,
  readConsumerManifest,
  type ConsumerManifest,
} from "./consumer-manifest.ts"

/** A manifest plus where it was read from. */
export interface RuntimeConsumerManifest {
  readonly manifest: ConsumerManifest
  readonly source: "runtime" | "bundled"
  /** Why the runtime copy was not used; present only when `source` is bundled. */
  readonly issue?: string
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Validate one manifest and, when given, enforce the expected consumer id. */
function readManifest(value: unknown, id: string | undefined): ConsumerManifest {
  const manifest = readConsumerManifest(value)
  if (id !== undefined && manifest.id !== id) {
    throw new ConsumerManifestError(
      `consumer manifest id ${JSON.stringify(manifest.id)} does not match the requested consumer ${JSON.stringify(id)}`,
    )
  }
  return manifest
}

/**
 * Load the runtime consumer manifest, falling back to the bundled copy.
 *
 * `data` is the parsed runtime projection; `undefined` means the runtime file
 * was not present or could not be parsed. Any other value is treated as the
 * manifest and validated. `id`, when passed, must match the manifest's own id
 * (on BOTH sides) so a projection can never answer for another app.
 *
 * Returns `{ source: "runtime" }` when the runtime copy is valid. On a missing
 * or invalid runtime copy it returns the validated bundled manifest with
 * `source: "bundled"` and an `issue`. Throws only when the BUNDLED manifest
 * itself is invalid (nothing can be loaded).
 */
export function loadRuntimeConsumerManifest(
  data: unknown,
  bundled: unknown,
  id?: string,
): RuntimeConsumerManifest {
  if (data !== undefined) {
    try {
      return { manifest: readManifest(data, id), source: "runtime" }
    } catch (error) {
      return {
        manifest: readManifest(bundled, id),
        source: "bundled",
        issue: `runtime manifest is invalid: ${describe(error)}`,
      }
    }
  }

  return {
    manifest: readManifest(bundled, id),
    source: "bundled",
    issue: "runtime manifest is missing",
  }
}
