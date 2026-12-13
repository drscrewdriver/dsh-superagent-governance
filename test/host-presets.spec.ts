import { describe, expect, it } from 'vitest'

import { classifyPresetService } from '../src/compat/host-presets.ts'

describe('agentPresets capability probe', () => {
  it('classifies a 0.1.x service by copy()', () => {
    const face = classifyPresetService({
      list: async () => [],
      resolve: async () => ({ id: 'x', path: '/tmp/x' }),
      copy: async () => {},
      readDocument: async () => ({ agentPreset: 'x', content: '' }),
    })
    expect(face.generation).toBe('legacy')
  })

  it('classifies a 0.2.x service by register() + readDocument()', () => {
    const face = classifyPresetService({
      list: async () => [],
      readDocument: async () => ({ agentPreset: 'standard', content: '' }),
      register: async () => async () => {},
    })
    expect(face.generation).toBe('modern')
  })

  it('prefers the legacy arm when a host exposes copy() and readDocument()', () => {
    // 0.1.5 carries BOTH readDocument and copy; ordering the probe the other
    // way would silently drop the disk-authoring arm on the line that needs it.
    const face = classifyPresetService({
      list: async () => [],
      copy: async () => {},
      readDocument: async () => ({ agentPreset: 'x', content: '' }),
    })
    expect(face.generation).toBe('legacy')
  })

  it('throws a named error when neither face is present', () => {
    expect(() => classifyPresetService({ list: async () => [] })).toThrow(/agentPresets service exposes neither/)
    expect(() => classifyPresetService(undefined)).toThrow(/agentPresets service exposes neither/)
  })
})
