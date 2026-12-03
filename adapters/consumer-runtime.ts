import GLib from "gi://GLib?version=2.0"
import {
  loadRuntimeConsumerManifest as loadRuntimeConsumerManifestCore,
  type RuntimeConsumerManifest,
} from "../ports/consumer-runtime"

/**
 * The live consumer-manifest source (REQ-155).
 *
 * Provisioning writes the validated per-app manifest projection to
 * `<XDG_DATA_HOME>/dotfiles/icon-consumers/<id>.json`, next to the app's other
 * generated data. The bench can write the same file to apply an edit live; the
 * app picks it up on restart (AGS re-evaluates this module). The app's bundled
 * `icon-consumer.yaml` is the always-available fallback.
 *
 * This file is the GLib binding: the default path, the read + JSON parse, the
 * `console.warn` sink and the once-per-id warning guard. The validation and the
 * runtime/bundled decision live in the pure `../ports/consumer-runtime`.
 *
 * A missing runtime file is NORMAL: the bundled manifest is returned silently.
 * A file that exists but cannot be read, parsed, validated or matched to `id`
 * falls back to the bundled manifest and warns ONCE per id. Nothing throws at
 * the caller except an invalid BUNDLED manifest (a packaging bug).
 */

/** The runtime projection path for one consumer (provisioning/bench write it). */
export function runtimeConsumerManifestPath(id: string): string {
  return `${GLib.get_user_data_dir()}/dotfiles/icon-consumers/${id}.json`
}

/** Ids already warned about; the adapter is module-scoped, so this is per app. */
const warned = new Set<string>()

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Load the live consumer manifest for `id`, or the bundled fallback.
 *
 * Reads and parses the runtime file; the pure core validates it and returns the
 * bundled manifest with an `issue` when the runtime copy is unusable. A missing
 * file is silent; an existing-but-invalid file warns once per id.
 */
export function loadRuntimeConsumerManifest(
  id: string,
  bundled: unknown,
): RuntimeConsumerManifest {
  const path = runtimeConsumerManifestPath(id)

  let present = false
  let data: unknown = undefined
  let readIssue: string | null = null

  try {
    present = GLib.file_test(path, GLib.FileTest.EXISTS)
    if (present) {
      const [ok, bytes] = GLib.file_get_contents(path)
      if (!ok) {
        readIssue = "unreadable (file_get_contents failed)"
      } else {
        try {
          data = JSON.parse(new TextDecoder("utf-8").decode(bytes))
        } catch (error) {
          readIssue = `not valid JSON (${describe(error)})`
        }
      }
    }
  } catch (error) {
    present = true
    readIssue = `unreadable (${describe(error)})`
  }

  const loaded = loadRuntimeConsumerManifestCore(data, bundled, id)
  if (present && loaded.source === "bundled" && !warned.has(id)) {
    warned.add(id)
    console.warn(
      `ags-platform consumer "${id}": runtime manifest "${path}" is unusable (${readIssue ?? loaded.issue ?? "invalid manifest"}); using the bundled manifest`,
    )
  }
  return loaded
}
