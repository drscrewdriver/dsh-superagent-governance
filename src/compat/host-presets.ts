/**
 * Host preset-service generation probe — the ONE narrow-waist capability read
 * for the two incompatible `agentPresets` faces.
 *
 * The service moved between the 0.1.x and 0.2.x lines (measured on farm cells
 * 0.1.0-rc.8 / 0.1.5-rc.3 / 0.2.1-rc.3 / 0.2.2-rc.5 / 0.2.3-alpha.2):
 *
 *   line          package                        copy  register  readDocument  resolve().path
 *   0.1.5-rc.3    @deepseek-ai/dsh-agent-presets  yes   no        yes           yes
 *   0.2.1 -> 0.2.3  @deepseek-ai/dsh-agent-preset-registry  no  yes  yes     no
 *
 * `copy()` is a disk-authoring API (it clones a preset DIRECTORY and
 * `resolve().path` names the composition file inside it). 0.2.x replaced that
 * directory model with declaration rows: `register({ id, plugins })` is the
 * only runtime authoring face and `AgentPreset` no longer carries a path.
 *
 * Capability probe, never a version read: the `-alpha`/`-rc` tags make a
 * version comparison the least reliable signal available.
 */
import type { EntryRow } from './entry-yaml.ts'

/** Preset metadata as both lines publish it. */
export interface HostPresetRow {
  readonly id: string
  readonly name?: string
  readonly description?: string
  readonly path?: string
}

/** The 0.1.x face: disk-authoring via `copy()` + `resolve().path`. */
export interface LegacyPresetService {
  list(): Promise<HostPresetRow[]>
  resolve(id?: string): Promise<HostPresetRow>
  copy(from: string, id: string, name?: string): Promise<void>
}

/** One composition document, as 0.2.x `readDocument()` returns it. */
export interface PresetDocument {
  readonly agentPreset: string
  readonly content: string
  readonly name?: string
  readonly description?: string
}

/** The 0.2.x face: runtime registration via `register()`. */
export interface ModernPresetService {
  list(): Promise<HostPresetRow[]>
  readDocument(agentPreset: string): Promise<PresetDocument>
  register(definition: {
    readonly id: string
    readonly name?: string
    readonly description?: string
    readonly order?: number
    readonly plugins: readonly EntryRow[]
  }): Promise<() => Promise<void>>
}

export type PresetServiceFace =
  | { readonly generation: 'legacy', readonly service: LegacyPresetService }
  | { readonly generation: 'modern', readonly service: ModernPresetService }

/**
 * Classify a resolved `agentPresets` service.
 *
 * `register` + `readDocument` is checked first: 0.2.x never carries `copy`,
 * while 0.1.5 carries `readDocument` too — so ordering the probe the other way
 * would misclassify 0.1.5 as modern and lose the disk-authoring arm.
 */
export function classifyPresetService(service: unknown): PresetServiceFace {
  const face = service as Partial<ModernPresetService & LegacyPresetService> | null | undefined
  if (typeof face?.copy === 'function') {
    return { generation: 'legacy', service: face as LegacyPresetService }
  }
  if (typeof face?.register === 'function' && typeof face?.readDocument === 'function') {
    return { generation: 'modern', service: face as ModernPresetService }
  }
  throw new Error(
    'yu-governance: the host agentPresets service exposes neither copy() (0.1.x) '
    + 'nor register()+readDocument() (0.2.x); cannot install the preset',
  )
}
