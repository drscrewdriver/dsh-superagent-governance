/**
 * Entry-list YAML codec — the ONE seam where this plugin touches the host's
 * preset dialect.
 *
 * `@deepseek-ai/cordis-plugin-include` swapped its YAML implementation on the
 * 1.2.0 line (dsh >= 0.2.3-alpha.1). The 1.0/1.1 lines exported the configured
 * `js-yaml` schema as `entryListSchema` ("*Exported so config tooling parses
 * and prints exactly the dialect this include mounts*"); 1.2.0 exports
 * `parseEntryYaml` / `stringifyEntryYaml` over the `yaml` package instead and
 * no longer exports `entryListSchema` at all.
 *
 * A NAMED import of the missing member is an ESM link-time failure: the whole
 * module dies with "does not provide an export named 'entryListSchema'" before
 * a single row is parsed. So the caller loads the package by SPECIFIER and
 * hands the namespace here, where a missing member degrades to a runtime fact.
 *
 * Both arms call the host's own dialect rather than re-implementing one — that
 * is the whole reason `entryListSchema` was exported in the first place. The
 * parsed `{ __jsExpr }` shape is identical across both lines, so `!!js`
 * expression nodes never cross arms.
 */
import { load } from 'js-yaml'
import type { Schema } from 'js-yaml'

/** One row of a Cordis entry list, structurally (no host type import). */
export interface EntryRow {
  id?: string
  name?: string
  disabled?: unknown
  [key: string]: unknown
}

/** The 1.2.0 line: two functions over the host's `yaml` dependency. */
interface IncludeModernFace {
  parseEntryYaml(content: string): unknown
}

/** The 1.0/1.1 lines: the configured js-yaml schema, used with js-yaml itself. */
interface IncludeLegacyFace {
  entryListSchema: Schema
}

/** Parse one preset document into entry rows. */
export type EntryParser = (source: string, at: string) => EntryRow[]

/**
 * Pick the parser arm from the include package namespace.
 *
 * Capability probe, never a version read: the 1.2.0 line is still on its
 * `-alpha` tags, where a version comparison is the least reliable signal this
 * plugin could use.
 */
export function selectEntryParser(namespace: unknown): EntryParser {
  const modern = namespace as Partial<IncludeModernFace> | null | undefined
  if (typeof modern?.parseEntryYaml === 'function') {
    const parse = modern.parseEntryYaml
    return (source, at) => asEntryList(parse(source), at)
  }
  const legacy = namespace as Partial<IncludeLegacyFace> | null | undefined
  const schema = legacy?.entryListSchema
  if (schema !== undefined && schema !== null) {
    return (source, at) => asEntryList(load(source, { schema }), at)
  }
  throw new Error(
    'yu-governance: unsupported @deepseek-ai/cordis-plugin-include — '
    + 'neither parseEntryYaml (1.2.0+) nor entryListSchema (<=1.1.0) is exported',
  )
}

function asEntryList(parsed: unknown, at: string): EntryRow[] {
  if (!Array.isArray(parsed)) {
    throw new TypeError(`yu-governance: ${at} is not a top-level entry list`)
  }
  return parsed as EntryRow[]
}
