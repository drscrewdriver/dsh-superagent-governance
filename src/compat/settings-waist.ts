/**
 * Settings registration waist — the ONE seam where this plugin touches the
 * `ctx.settings` registration API.
 *
 * The capability moved twice (measured on farm cells 0.1.0-rc.8 through
 * 0.2.3-alpha.2):
 *
 *   0.1.0-rc.8 / 0.1.1-rc.x   register(ns, schema, options)   + settingsNamespace() export
 *   0.1.2-rc.1 / 0.1.5-rc.x   installSection(ctx, ns, ...)    — settingsNamespace() GONE
 *   0.1.7-rc.1 -> 0.2.3       neither; the Loader owns the config entry, so
 *                             the auto-generated settings form is the surface
 *
 * Two separate link-time hazards live here:
 *   - `settingsNamespace` is a NAMED export that exists only on 0.1.0/0.1.1.
 *     Importing it by name kills the module on every later line, so the value
 *     is read off a NAMESPACED import instead.
 *   - `register` and `installSection` are instance capabilities, not exports,
 *     so they are probed on the resolved service.
 *
 * Every line degrades instead of throwing: a host without a registration face
 * still gets the plugin, just configured from the composition entry alone.
 */
import * as settingsNamespaceModule from '@deepseek-ai/dsh-settings';

/** Resolve the namespace through whichever line exports the helper. */
export function settingsNamespaceOf(ns: string): string {
  const helper = (settingsNamespaceModule as { settingsNamespace?: (value: string) => string }).settingsNamespace;
  return typeof helper === 'function' ? helper(ns) : ns;
}

interface SettingsFace {
  register?: (ns: string, schema: unknown, options?: unknown) => unknown;
  installSection?: (ctx: unknown, ns: string, schema: unknown, base: unknown, hooks: unknown) => unknown;
}

export type SettingsRegistration = 'register' | 'installSection' | 'none';

/**
 * Register the namespace schema on whichever face this host exposes.
 *
 * `base` carries the composition-entry config so the host-resolved value
 * layers it below the user document, matching what the pre-0.1.0 code did with
 * the schema's own defaults.
 */
export function registerSettingsNamespace(
  ctx: { inject(deps: string[], callback: (scoped: { settings: unknown }) => void): unknown },
  ns: string,
  schema: unknown,
  base: Record<string, unknown>,
): SettingsRegistration {
  let registration: SettingsRegistration = 'none';

  ctx.inject(['settings'], (scoped) => {
    const service = scoped.settings as SettingsFace | null | undefined;
    if (service === null || service === undefined) return;

    if (typeof service.installSection === 'function') {
      service.installSection(ctx, ns, schema, base, {});
      registration = 'installSection';
      return;
    }
    if (typeof service.register === 'function') {
      service.register(ns, schema, { base });
      registration = 'register';
    }
  });

  return registration;
}
