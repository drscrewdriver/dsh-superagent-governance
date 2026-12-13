/**
 * Local declarations for the host service faces this plugin touches.
 *
 * The host packages that AUGMENT `Context` (`@deepseek-ai/dsh-tools`,
 * `@deepseek-ai/dsh-agent-presets`) are peers whose names changed across the
 * lines this plugin supports — `dsh-agent-presets` does not exist on 0.2.x at
 * all. A type-only import of a package that is absent on the host being built
 * for is a resolution error, and importing the OTHER name fails on the first
 * line. So the narrow shapes are declared here and stay stable across both.
 *
 * Runtime behaviour never depends on these: every face is capability-probed
 * (see `host-presets.ts` and `settings-waist.ts`).
 */
import type { Context } from '@deepseek-ai/cordis';

/** Minimal tool-registration face (`@deepseek-ai/dsh-tools`). */
export interface HostToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly parameters: unknown;
  readonly handler: (...args: never[]) => unknown;
}

/** Minimal agent-preset service face, both generations (see host-presets.ts). */
export interface HostAgentPresets {
  readonly copy?: unknown;
  readonly register?: unknown;
  readonly readDocument?: unknown;
  list(): Promise<Array<{ id: string, name?: string, description?: string, path?: string }>>;
  resolve(id?: string): Promise<{ id: string, path?: string }>;
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Present once `@deepseek-ai/dsh-tools` composed. */
    tools: { register(definition: HostToolDefinition, options?: unknown): () => void };
    /** Present once a settings provider composed; shape varies by generation. */
    settings: unknown;
    /** Present once a preset service composed; shape varies by generation. */
    agentPresets: HostAgentPresets;
  }
}

/** Referenced so the augmentation above is definitely applied. */
export type HostContext = Context;
