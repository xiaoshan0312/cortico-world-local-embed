// 类型垫片：让本扩展能单独 tsc 检查，不拖入 Cortico 整个源码树。
// 形状按记忆扩展（cortico-world-memory）的同一份 shim 抄的，运行期这些 `import type` 会被擦掉，
// 框架用自己的模块钩子解析 `cortico/*`。
declare module 'cortico/core/types.ts' {
  export type ToolTag = 'read' | 'write' | 'speak' | 'act' | 'flow' | 'snapshot';
  export type DescribeText = { zh: string; en: string } | string;
  export type EventOrigin = 'external' | 'internal';

  export interface Logger {
    info: (...args: unknown[]) => void;
    warn: (...args: unknown[]) => void;
    error: (...args: unknown[]) => void;
    [k: string]: unknown;
  }

  export interface ToolOutcome {
    text: string;
    blobs?: unknown[];
    failed?: boolean;
  }
  export interface ToolSpec {
    name: string;
    description: string | DescribeText;
    parameters: Record<string, unknown>;
    tags: readonly ToolTag[];
    summary?: DescribeText;
    barrierAfter?: boolean;
    endsTurn?: boolean;
  }
  export interface ToolDef {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    tags: readonly ToolTag[];
    barrierAfter?: boolean;
    endsTurn?: boolean;
    handler: (args: Record<string, unknown>, ctx: unknown) => Promise<string | ToolOutcome>;
  }

  export interface EventDescribe {
    type: string;
    description: DescribeText;
    trigger?: 'wake' | 'piggyback';
  }
  export interface PromptDocDecl {
    key: string;
    title: string;
    description: string;
    path: string;
    role: string;
    vars?: { name: string; description?: string }[];
  }
  export interface ConfigGroup {
    id: string;
    owner: string;
    schema: Record<string, unknown>;
  }
  export interface WorldSection {
    enabled: boolean;
    [k: string]: unknown;
  }

  export interface WorldHost {
    pushEvent: (e: Record<string, unknown>, opts?: Record<string, unknown>) => Promise<unknown>;
    log: Logger;
    deploymentDir?: string;
    [k: string]: unknown;
  }

  export interface World {
    id: string;
    envPromptVars(): Record<string, string> | null;
    tools(): ToolDef[];
    webUi?(): Record<string, unknown>;
    start(host: WorldHost): Promise<void>;
    stop(): void | Promise<void>;
  }
}

declare module 'cortico/world.ts' {
  import type { World, WorldSection, ConfigGroup, EventDescribe, ToolSpec, DescribeText } from 'cortico/core/types.ts';
  export interface WorldContext<S extends WorldSection = WorldSection> {
    cfg: S;
    timezone: string;
    language?: string;
    /** 部署的数据目录（持久化数据写这里）。 */
    dataDir?: string;
    [k: string]: unknown;
  }
  export interface WorldDescribeDecl {
    tools?: ToolSpec[];
    events?: EventDescribe[];
    [k: string]: unknown;
  }
  export interface WorldDefinition<S extends WorldSection = WorldSection> {
    id: string;
    label: string;
    defaults(): S;
    preflight?(ctx: WorldContext<S>): void;
    create(ctx: WorldContext<S>): World;
    describe?: WorldDescribeDecl;
  }
  export function describeTools(specs: ToolSpec[], summaries: Record<string, DescribeText>): ToolSpec[];
}
