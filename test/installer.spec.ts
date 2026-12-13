import { describe, expect, it, vi } from 'vitest'

import { installLegacy, installModern } from '../src/installer.ts'
import { YU_PRESET_ID } from '../src/contracts.ts'

const DOCUMENT = [
  '- id: persona',
  "  name: '@deepseek-ai/dsh-persona'",
  '- id: tool-fs',
  "  name: '@deepseek-ai/dsh-tool-fs'",
  '',
].join('\n')

function fakeCtx() {
  const effects: Array<() => unknown> = []
  return {
    logger: { info: vi.fn(), warn: vi.fn() },
    effect: (body: () => () => unknown, _label?: string) => { effects.push(body()); return async () => {} },
    effects,
  }
}

const parseYaml = (content: string) => {
  const rows: Array<Record<string, unknown>> = []
  for (const line of content.split('\n')) {
    const id = /^- id: (.+)$/.exec(line)
    if (id) rows.push({ id: id[1] })
    const name = /^ {2}name: '(.+)'$/.exec(line)
    if (name) rows[rows.length - 1].name = name[1]
  }
  return rows
}

const namespace = { parseEntryYaml: parseYaml }

describe('installer', () => {
  it('registers the modern preset with our tool row appended', async () => {
    const ctx = fakeCtx()
    const register = vi.fn(async () => async () => {})
    const service = {
      list: vi.fn(async () => []),
      readDocument: vi.fn(async () => ({ agentPreset: 'standard', content: DOCUMENT })),
      register,
    }
    await installModern(ctx as never, service as never, namespace)

    expect(register).toHaveBeenCalledTimes(1)
    const definition = register.mock.calls[0][0] as unknown as { id: string, order: number, plugins: Array<{ id: string }> }
    expect(definition.id).toBe(YU_PRESET_ID)
    expect(definition.order).toBe(6)
    expect(definition.plugins.map(row => row.id)).toEqual(['persona', 'tool-fs', 'yu-governance-tool'])
    // The disposer must be handed to the fiber, or HMR leaves a dead preset.
    expect(ctx.effects).toHaveLength(1)
  })

  it('is idempotent: a second apply does not register again', async () => {
    const ctx = fakeCtx()
    const register = vi.fn(async () => async () => {})
    const service = {
      list: vi.fn(async () => [{ id: YU_PRESET_ID }]),
      readDocument: vi.fn(async () => ({ agentPreset: 'standard', content: DOCUMENT })),
      register,
    }
    await installModern(ctx as never, service as never, namespace)
    expect(register).not.toHaveBeenCalled()
    expect(ctx.effects).toHaveLength(0)
  })

  it('does not duplicate the tool row when the standard already mounts it', async () => {
    const ctx = fakeCtx()
    const register = vi.fn(async () => async () => {})
    const service = {
      list: vi.fn(async () => []),
      readDocument: vi.fn(async () => ({
        agentPreset: 'standard',
        content: DOCUMENT + "- id: yu-governance-tool\n  name: 'dsh-superagent-governance/tool'\n",
      })),
      register,
    }
    await installModern(ctx as never, service as never, namespace)
    const definition = register.mock.calls[0][0] as unknown as { plugins: Array<{ id: string }> }
    expect(definition.plugins.filter(row => row.id === 'yu-governance-tool')).toHaveLength(1)
  })

  it('leaves a legacy preset the bundle does not manage untouched', async () => {
    const ctx = fakeCtx()
    const copy = vi.fn(async () => {})
    const service = {
      list: vi.fn(async () => [{ id: YU_PRESET_ID, path: 'C:/nowhere/preset.yml' }]),
      resolve: vi.fn(),
      copy,
    }
    await installLegacy(ctx as never, service as never)
    expect(copy).not.toHaveBeenCalled()
    expect(ctx.logger.warn).toHaveBeenCalledTimes(1)
    expect(String(ctx.logger.warn.mock.calls[0][0])).toContain('not managed by dsh-superagent-governance')
  })
})
