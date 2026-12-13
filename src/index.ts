/** Installer entry: creates the 鱼氏两官制 preset from the target DSH version's
 *  standard preset and injects our tool row into its composition.
 *
 *  Two host generations, one capability probe (see `compat/host-presets.ts`):
 *   - 0.1.x exposes `agentPresets.copy()` and `resolve().path` — a preset is a
 *     DIRECTORY, so installing means cloning and editing files (`installer.ts`
 *     legacy arm, byte-for-byte the pre-0.1.0 behaviour).
 *   - 0.2.x dropped both; `register({ id, plugins })` is the only runtime
 *     authoring face and presets are declaration rows, never directories
 *     (modern arm).
 *
 *  The include package is loaded by SPECIFIER at call time, never by a static
 *  named import: `entryListSchema` only exists on the 1.0/1.1 line, so naming
 *  it here would be an ESM link-time failure that kills this module before
 *  `apply()` runs (the same defect CCI 0.22.2 fixed, issue #14).
 */
import type { Context } from '@deepseek-ai/cordis';
import type {} from './compat/host-types.ts';

import { YU_PRESET_ID } from './contracts.ts';
import { classifyPresetService } from './compat/host-presets.ts';
import { installLegacy, installModern } from './installer.ts';

export const name = 'yu-governance';
export const inject = ['agentPresets'];

/** Load a peer package by specifier so a missing member cannot fail linking. */
async function loadIncludeNamespace(): Promise<unknown> {
  try {
    return await import('@deepseek-ai/cordis-plugin-include');
  } catch (error) {
    throw new Error(
      'yu-governance: cannot load @deepseek-ai/cordis-plugin-include, which the 0.2.x preset '
      + `dialect needs: ${(error as Error).message}`,
    );
  }
}

export async function apply(ctx: Context): Promise<void> {
  const face = classifyPresetService(ctx.agentPresets);

  if (face.generation === 'legacy') {
    await installLegacy(ctx, face.service);
    return;
  }
  await installModern(ctx, face.service, await loadIncludeNamespace());
}

export { YU_PRESET_ID };
