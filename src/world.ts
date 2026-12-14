import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { World, WorldHost, ToolDef, ToolSpec } from 'cortico/core/types.ts';
import type { WorldContext } from 'cortico/world.ts';
import { LOCAL_EMBED_DEFAULTS, LOCAL_EMBED_CONFIG_GROUP, type LocalEmbedConfig } from './config.ts';

const SERVER_PY = fileURLToPath(new URL('./server.py', import.meta.url));

/** 一个只读的状态工具：给模型看「服务在不在」，也方便人排查。 */
function statusTool(getStatus: () => Promise<string>): ToolDef {
  return {
    name: 'embed_status',
    description: '看本地向量服务在不在：模型目录、端口通不通、向量维度。',
    parameters: { type: 'object', additionalProperties: false, properties: {}, required: [] },
    tags: ['read'],
    handler: async () => {
      try {
        return await getStatus();
      } catch (e: any) {
        return `⚠ 调用失败: ${e?.message ?? e}`;
      }
    },
  };
}

export class LocalEmbedWorld implements World {
  readonly id = 'local-embed';
  private host: WorldHost | null = null;
  private proc: ChildProcess | null = null;

  constructor(private readonly ctx: WorldContext<LocalEmbedConfig>) {}

  private get cfg(): LocalEmbedConfig {
    return this.ctx.cfg;
  }

  private get dataDir(): string {
    const d = (this.ctx as { dataDir?: unknown }).dataDir;
    return typeof d === 'string' && d ? d : '.';
  }

  private get modelDir(): string {
    const m = (this.cfg.modelDir ?? '').trim();
    return m || join(this.dataDir, 'models', 'bge-onnx');
  }

  private get port(): number {
    const p = Number(this.cfg.port);
    return Number.isFinite(p) && p > 0 ? p : LOCAL_EMBED_DEFAULTS.port;
  }

  private get endpoint(): string {
    return `http://127.0.0.1:${this.port}/v1/embeddings`;
  }

  /** 本 World 不往提示词里塞东西。 */
  envPromptVars(): Record<string, string> | null {
    return null;
  }

  tools(): ToolDef[] {
    return [statusTool(() => this.describeStatus())];
  }

  /** 自描述用：不启动任何东西，只读工具表。 */
  static describeToolSpecs(): ToolSpec[] {
    const ctx = {
      id: 'local-embed',
      cfg: { ...LOCAL_EMBED_DEFAULTS },
      timezone: 'UTC',
      botName: '',
      botDir: '',
      packageDir: '',
      dataDir: '',
      repoRoot: '',
    } as unknown as WorldContext<LocalEmbedConfig>;
    return new LocalEmbedWorld(ctx).tools() as ToolSpec[];
  }

  webUi() {
    return {
      config: [LOCAL_EMBED_CONFIG_GROUP],
    };
  }

  private async ping(): Promise<{ ok: boolean; detail: string }> {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 1500);
      const r = await fetch(`http://127.0.0.1:${this.port}/health`, { signal: ac.signal });
      clearTimeout(t);
      if (!r.ok) return { ok: false, detail: `HTTP ${r.status}` };
      const j = (await r.json()) as { ok?: boolean; dim?: number };
      return { ok: j?.ok === true, detail: `dim=${j?.dim ?? '?'}` };
    } catch (e: any) {
      return { ok: false, detail: e?.name === 'AbortError' ? '超时' : '连不上' };
    }
  }

  private async describeStatus(): Promise<string> {
    const modelOk = existsSync(join(this.modelDir, 'model_quantized.onnx'));
    const p = await this.ping();
    const lines = [
      `服务：${p.ok ? '在线' : '不在线'}（${p.detail}）`,
      `端点：${this.endpoint}`,
      `模型目录：${this.modelDir}（${modelOk ? '在' : '缺 model_quantized.onnx'}）`,
      `进程：${this.proc && !this.proc.killed ? '本 World 起的' : '不是本 World 起的（或没起）'}`,
    ];
    return lines.join('\n');
  }

  private launch(): void {
    if (this.proc && !this.proc.killed) return;
    const modelOk = existsSync(join(this.modelDir, 'model_quantized.onnx'));
    if (!modelOk) {
      this.host?.log.info(`[local-embed] 模型不在：${this.modelDir}，先跑 node src/download-model.mjs`);
      return;
    }
    const python = (this.cfg.pythonPath ?? '').trim() || 'python';
    const child = spawn(python, [SERVER_PY], {
      env: {
        ...process.env,
        EMB_MODEL: this.modelDir,
        EMB_PORT: String(this.port),
        EMB_HOST: '127.0.0.1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    this.proc = child;
    child.stdout?.on('data', (d) => this.host?.log.info(`[local-embed] ${String(d).trim()}`));
    child.stderr?.on('data', (d) => this.host?.log.info(`[local-embed] ${String(d).trim()}`));
    child.on('error', (e) => {
      this.host?.log.info(`[local-embed] 拉起失败：${e?.message ?? e}（pythonPath 指向的 python 能找到吗）`);
      if (this.proc === child) this.proc = null;
    });
    child.on('exit', (code) => {
      this.host?.log.info(`[local-embed] 服务退出 code=${code}`);
      if (this.proc === child) this.proc = null;
    });
    this.host?.log.info(`[local-embed] 已拉起服务 port=${this.port} model=${this.modelDir}`);
  }

  async start(host: WorldHost): Promise<void> {
    this.host = host;
    if (this.cfg.autoStart === false) return;
    const p = await this.ping();
    if (p.ok) {
      host.log.info(`[local-embed] 端口 ${this.port} 上已经有服务，不重复拉起`);
      return;
    }
    this.launch();
  }

  async stop(): Promise<void> {
    if (this.proc && !this.proc.killed) {
      try {
        this.proc.kill();
      } catch {
        /* ignore */
      }
    }
    this.proc = null;
  }
}
