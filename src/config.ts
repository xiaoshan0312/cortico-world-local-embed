import type { ConfigGroup } from 'cortico/core/types.ts';

/**
 * 部署里 `worlds.local-embed` 配置段的形状。`ctx.cfg` 是它的活引用。
 * 改端口 / 模型目录这类键需要重启 World 才生效。
 */
export interface LocalEmbedConfig {
  /** 框架对账用，恒为 true。 */
  enabled: boolean;
  [k: string]: unknown;
  /** 服务端口（127.0.0.1 上）。 */
  port: number;
  /** 用哪个 python：留空 = PATH 里的 python。 */
  pythonPath: string;
  /** 模型目录：留空 = <dataDir>/models/bge-onnx。 */
  modelDir: string;
  /** World 启动时顺便把服务拉起来。 */
  autoStart: boolean;
}

export const LOCAL_EMBED_DEFAULTS: LocalEmbedConfig = {
  enabled: true,
  port: 8766,
  pythonPath: '',
  modelDir: '',
  autoStart: true,
};

export const LOCAL_EMBED_CONFIG_GROUP: ConfigGroup = {
  id: 'world:local-embed',
  owner: 'world:local-embed',
  schema: {
    type: 'object',
    title: '本地向量服务',
    description: '本地 ONNX embeddings 服务（bge-small-zh-v1.5）。给记忆系统当 embeddingProvider=http 的端点用。',
    properties: {
      'worlds.local-embed.port': { type: 'number', title: '端口', description: '服务监听的端口（127.0.0.1）。改后须重启 World。' },
      'worlds.local-embed.pythonPath': { type: 'string', title: 'Python 路径', description: '留空用 PATH 里的 python；要指定就填 python.exe 的绝对路径。', 'x-hot': true },
      'worlds.local-embed.modelDir': { type: 'string', title: '模型目录', description: '留空 = <数据目录>/models/bge-onnx。要有 model_quantized.onnx、tokenizer.json、tokenizer_config.json。', 'x-hot': true },
      'worlds.local-embed.autoStart': { type: 'boolean', title: '启动时自启服务', description: 'World 启动时顺手把服务拉起来。', 'x-hot': true },
    },
  },
};
