import type { DescribeText, EventDescribe } from 'cortico/core/types.ts';
import type { WorldDefinition } from 'cortico/world.ts';
import { describeTools } from 'cortico/world.ts';
import { LOCAL_EMBED_DEFAULTS, type LocalEmbedConfig } from './config.ts';
import { LocalEmbedWorld } from './world.ts';

/** 每个工具一句给人看的话；市场与扩展页按界面语言取。 */
const TOOL_SUMMARIES: Record<string, DescribeText> = {
  embed_status: {
    zh: '看本地向量服务在不在：模型目录、端口通不通、向量维度。',
    en: 'Check the local embedding service: model directory, port and dimension.',
  },
};

const EVENTS: EventDescribe[] = [];

export const LOCAL_EMBED_WORLD: WorldDefinition<LocalEmbedConfig> = {
  id: 'local-embed',
  label: '本地向量服务',
  defaults: () => ({ ...LOCAL_EMBED_DEFAULTS }),
  create: (ctx) => new LocalEmbedWorld(ctx),
  describe: {
    tools: describeTools(LocalEmbedWorld.describeToolSpecs(), TOOL_SUMMARIES),
    events: EVENTS,
  },
};
