import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_SCHEMA, Type } from 'js-yaml'

import { selectEntryParser } from '../src/compat/entry-yaml.ts'

/**
 * A schema carrying one tag only this arm can resolve — proves arm selection.
 * js-yaml exposes no `Schema.create`; a schema is derived from a base with
 * `extend()`.
 */
const legacySchema = DEFAULT_SCHEMA.extend({
  explicit: [new Type('!yu-row', { kind: 'scalar', construct: (value: string) => `legacy-arm:${value}` })],
})

const SOURCE = [
  '- id: persona',
  "  name: '@deepseek-ai/dsh-persona'",
  '- id: tool-fs',
  "  name: '@deepseek-ai/dsh-tool-fs'",
  '',
].join('\n')

describe('entry-list YAML codec', () => {
  it('parses through the 1.2.0 parseEntryYaml face', () => {
    const parseEntryYaml = vi.fn(() => [{ id: 'persona' }, { id: 'tool-fs' }])
    const parse = selectEntryParser({ parseEntryYaml })
    const rows = parse(SOURCE, 'test')
    expect(rows.map(row => row.id)).toEqual(['persona', 'tool-fs'])
    expect(parseEntryYaml).toHaveBeenCalledTimes(1)
  })

  it('parses through the <=1.1.0 entryListSchema face', () => {
    const parse = selectEntryParser({ entryListSchema: legacySchema })
    // The custom tag resolves only because THIS arm hands js-yaml the host
    // schema; the 1.2.0 arm would have thrown on an unknown tag.
    const rows = parse('- id: x\n  tag: !yu-row anything\n', 'test')
    expect((rows[0] as { tag?: string }).tag).toBe('legacy-arm:anything')
  })

  it('hands back the parsed rows untouched, so !!js nodes keep their shape', () => {
    // include 1.2.0 resolves `!!js <expr>` to { __jsExpr }. Re-stringifying and
    // re-parsing would drop the tag, so the codec must not touch the value.
    const disabled = { __jsExpr: "process.platform === 'win32'" }
    const rows = [{ id: 'tool-bash', disabled }]
    const parse = selectEntryParser({ parseEntryYaml: () => rows })
    expect(parse(SOURCE, 'test')).toBe(rows)
    expect(parse(SOURCE, 'test')[0].disabled).toBe(disabled)
  })

  it('throws a readable error when the namespace carries neither face', () => {
    expect(() => selectEntryParser({})).toThrow(/cordis-plugin-include/)
    expect(() => selectEntryParser({ Include: class {} })).toThrow(/entryListSchema/)
    expect(() => selectEntryParser(undefined)).toThrow(/parseEntryYaml/)
  })

  it('rejects a document that is not a top-level entry list', () => {
    const parse = selectEntryParser({ parseEntryYaml: () => ({ id: 'not-a-list' }) })
    expect(() => parse(SOURCE, 'test')).toThrow(/top-level entry list/)
  })
})
