# cortico-world-local-embed

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

仓库：<https://github.com/xiaoshan0312/cortico-world-local-embed> · [English](./README.en.md)

Cortico World 扩展：给「记忆系统」扩展接一个**本地**的向量服务。

装完以后，`mem_memory(action=recall)` 的语义检索不用联网、不要 API key，
用一块 ONNX 量化的小模型（bge-small-zh-v1.5，512 维，约 23 MB）在 CPU 上算。

## 它做什么

- 起一个 OpenAI 兼容的 embeddings 口：`POST http://127.0.0.1:8766/v1/embeddings`。
- 把模型、服务进程、端口都收在这个 World 里；在哪台机子、哪个目录，配置里填。
- 不碰记忆数据本身——记忆扩展那边的 `embeddingProvider=http` 一开就接上了。

## 依赖

- Node ≥ 22（宿主就是）
- Python ≥ 3.10，带 `onnxruntime`、`numpy`、`transformers`（只用来分词）
  ```
  pip install -r requirements.txt
  ```
- 一只模型目录（见下）

## 装

1. 把这个文件夹放进 `data/extensions/node_modules/cortico-world-local-embed/`
   （或者发布后从扩展页装）。
2. 下模型（约 23 MB）：
   ```
   node src/download-model.mjs <模型目录>
   ```
   默认下到 `<dataDir>/models/bge-onnx`。地址 Hugging Face，不通时走 hf-mirror。
   要的文件：`model_quantized.onnx`、`tokenizer.json`、`tokenizer_config.json`。
3. 在控制台里打开这个 World。它会在 `autoStart=true` 时顺手把服务拉起来
   （配置里的 python 路径、端口、模型目录都能改）。
4. 到「记忆系统」的配置里：`embeddingProvider` 选 `http`，
   `embeddingEndpoint` 填 `http://127.0.0.1:8766/v1/embeddings`。
5. 旧记忆要补向量的话：`mem_manage(action=backfill)`。第一次会慢，一条一条算。

## 配置

| 键 | 默认 | 意思 |
|---|---|---|
| port | 8766 | 服务端口 |
| pythonPath | 空（用 PATH 里的 python） | 要指定哪个 python 时填绝对路径 |
| modelDir | 空（= 数据目录下 models/bge-onnx） | 模型放哪 |
| autoStart | true | World 启动时把服务拉起来 |

## 工具

- `embed_status`：服务在不在、端口通不通、返回的维度。

## 注意

- 进程是跟着 World 起的，World 一停 / 宿主一关它就没了（也可以自己常驻）。
- 失败不影响记忆：记忆扩展那边调不通会自动退回 BM25 关键词检索。
- 内存：服务本身大约 200–600 MB（Python + onnxruntime）。

## 试一下（服务起来以后）

```bash
curl http://127.0.0.1:8766/health
# {"ok": true, "model": "...", "dim": 512}

curl -X POST http://127.0.0.1:8766/v1/embeddings \
  -H "Content-Type: application/json" \
  -d '{"input": ["今天天气不错", "明天要下雨"]}'
# {"object": "list", "model": "bge-small-zh-v1.5-onnx", "data": [{"embedding": [...512 个数]}], ...}
```

也可以拿 `embed_status` 工具看一眼，不用敲 curl。

## License

MIT
