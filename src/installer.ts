/** Preset installer — two arms over the one `agentPresets` seam.
 *
 *  legacy (0.1.x): copy the host's `standard` preset directory, append our tool
 *  row to its composition file, then stamp `preset.yml` + a marker file so we
 *  can tell our managed copy from a user-authored preset sharing the id.
 *  Behaviour is byte-for-byte the pre-0.1.0 implementation, moved here intact.
 *
 *  modern (0.2.x): read the host's `standard` declaration as entry-list YAML,
 *  append our tool row, and `register()` the result at runtime. Nothing is
 *  written to disk — 0.2.x replaced preset directories with declaration rows,
 *  so a forged directory is never read and a marker file has nothing to mark.
 */
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { readFile, rename, writeFile } from 'node:fs/promises';

import type { Context } from '@deepseek-ai/cordis';
import type { EntryRow } from './compat/entry-yaml.ts';

import {
  YU_MARKER_FILE,
  YU_PRESET_DISPLAY_NAME,
  YU_PRESET_ID,
} from './contracts.ts';
import { selectEntryParser } from './compat/entry-yaml.ts';
import type { LegacyPresetService, ModernPresetService } from './compat/host-presets.ts';

interface ManagedMarker {
  readonly package: 'dsh-superagent-governance';
  readonly presetVersion: 1;
}

/** Stable id of the row that mounts this bundle's tool half inside a preset. */
const TOOL_ROW_ID = 'yu-governance-tool';
const TOOL_ROW_NAME = 'dsh-superagent-governance/tool';

const TOOL_ROW = [
  '',
  '# Managed by dsh-superagent-governance (yu-governance preset).',
  `- id: ${TOOL_ROW_ID}`,
  `  name: '${TOOL_ROW_NAME}'`,
  '',
].join('\n');

const PROMPT_ROWS = [
  '',
  '# 鱼氏两官制 system-prompt addendum (managed).',
  '# Steward: entry, chat, dispatch, receive elder reports. No direct worker work.',
  '# Elder: mechanical patrol, surfaces stuck via yu_poll_inbox.',
  '# See README for details.',
  '',
].join('\n');

const PRESET_DESCRIPTION = '两官制：鱼总管做入口/派发/汇报；鱼阁老做定时巡检活跃 subagent、上报卡死。';

async function atomicWrite(path: string, content: string): Promise<void> {
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporary, content, 'utf8');
  await rename(temporary, path);
}

async function markerAt(directory: string): Promise<ManagedMarker | null> {
  try {
    const value = JSON.parse(await readFile(join(directory, YU_MARKER_FILE), 'utf8')) as Partial<ManagedMarker>;
    return value.package === 'dsh-superagent-governance' && value.presetVersion === 1
      ? { package: value.package, presetVersion: value.presetVersion }
      : null;
  } catch {
    return null;
  }
}

async function finishManagedPreset(compositionPath: string): Promise<void> {
  const directory = dirname(compositionPath);
  const composition = await readFile(compositionPath, 'utf8');

  if (!composition.includes(`name: '${TOOL_ROW_NAME}'`)) {
    await atomicWrite(compositionPath, composition.trimEnd() + TOOL_ROW + PROMPT_ROWS);
  }

  await atomicWrite(join(directory, 'preset.yml'), [
    `name: ${YU_PRESET_DISPLAY_NAME}`,
    `description: ${PRESET_DESCRIPTION}`,
    'order: 6',
    '',
  ].join('\n'));

  await atomicWrite(
    join(directory, YU_MARKER_FILE),
    `${JSON.stringify({
      package: 'dsh-superagent-governance',
      presetVersion: 1,
    } satisfies ManagedMarker, null, 2)}\n`,
  );
}

/** 0.1.x arm: disk-authoring through `copy()` and `resolve().path`. */
export async function installLegacy(ctx: Context, service: LegacyPresetService): Promise<void> {
  const existing = (await service.list()).find(preset => preset.id === YU_PRESET_ID);

  if (existing === undefined) {
    await service.copy('standard', YU_PRESET_ID, YU_PRESET_DISPLAY_NAME);
    const copied = await service.resolve(YU_PRESET_ID);
    const path = copied.path;
    if (path === undefined) {
      throw new Error('yu-governance: agentPresets.resolve() returned no path on a copy()-capable host');
    }
    await finishManagedPreset(path);
    ctx.logger.info(`installed 鱼氏两官制 preset "${YU_PRESET_ID}" from this Harness version's standard preset`);
    return;
  }

  const directory = existing.path === undefined ? undefined : dirname(existing.path);
  if (directory === undefined || (await markerAt(directory)) === null) {
    ctx.logger.warn(
      `preset "${YU_PRESET_ID}" already exists and is not managed by dsh-superagent-governance; leaving it unchanged`,
    );
    return;
  }

  await finishManagedPreset(existing.path!);
  ctx.logger.info(`refreshed managed 鱼氏两官制 preset "${YU_PRESET_ID}" composition`);
}

/**
 * 0.2.x arm: runtime registration through `register()`.
 *
 * The composition is rebuilt from the host's own `standard` declaration on
 * every boot, so the preset always tracks whatever that line ships. Repeated
 * `apply()` (bundle + HMR) is idempotent: `register` throws on a duplicate id,
 * so an existing row is left alone.
 */
export async function installModern(
  ctx: Context,
  service: ModernPresetService,
  namespace: unknown,
): Promise<void> {
  const parse = selectEntryParser(namespace);
  const existing = (await service.list()).find(preset => preset.id === YU_PRESET_ID);
  if (existing !== undefined) {
    ctx.logger.info(`preset "${YU_PRESET_ID}" is already registered on this host; leaving it unchanged`);
    return;
  }

  const document = await service.readDocument('standard');
  const rows = parse(document.content, `preset "${document.agentPreset}"`);
  if (rows.some(row => row.name === TOOL_ROW_NAME)) {
    ctx.logger.info(`preset "${YU_PRESET_ID}": the standard composition already mounts ${TOOL_ROW_NAME}`);
  }
  const plugins: EntryRow[] = rows.some(row => row.id === TOOL_ROW_ID || row.name === TOOL_ROW_NAME)
    ? rows
    : [...rows, { id: TOOL_ROW_ID, name: TOOL_ROW_NAME }];

  const dispose = await service.register({
    id: YU_PRESET_ID,
    name: YU_PRESET_DISPLAY_NAME,
    description: PRESET_DESCRIPTION,
    order: 6,
    plugins,
  });
  ctx.effect(() => dispose, 'yu-governance.preset');
  ctx.logger.info(
    `registered 鱼氏两官制 preset "${YU_PRESET_ID}" from this Harness version's standard declaration`,
  );
}
