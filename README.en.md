# cortico-world-local-embed

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Repo: <https://github.com/xiaoshan0312/cortico-world-local-embed> · [中文说明](./README.md)

A Cortico World extension that gives the **Memory** world a **local** embedding service.

With it, semantic recall (`mem_memory(action=recall)`) runs fully offline and needs no API key:
a small quantized ONNX model (bge-small-zh-v1.5, 512-dim, ~23 MB) on CPU.

## What it does

- Serves an OpenAI-compatible endpoint: `POST http://127.0.0.1:8766/v1/embeddings`.
- Keeps the model, the service process and the port inside this World; paths/ports live in config.
- Does not touch memory data — just switch the Memory world's `embeddingProvider` to `http`.

## Requirements

- Node ≥ 22 (the host already is)
- Python ≥ 3.10 with `onnxruntime`, `numpy`, `transformers` (tokenizer only)
  ```
  pip install -r requirements.txt
  ```
- A model directory (see below)

## Install

1. Put this folder at `data/extensions/node_modules/cortico-world-local-embed/`.
2. Download the model (~23 MB):
   ```
   node src/download-model.mjs <model dir>
   ```
   Defaults to `<dataDir>/models/bge-onnx`. Tries Hugging Face, then hf-mirror.
   Needs `model_quantized.onnx`, `tokenizer.json`, `tokenizer_config.json`.
3. Enable this World in the console. With `autoStart=true` it starts the service on boot.
4. In the Memory world's config: `embeddingProvider = http`,
   `embeddingEndpoint = http://127.0.0.1:8766/v1/embeddings`.
5. For old memories: `mem_manage(action=backfill)`.

## Config

| key | default | meaning |
|---|---|---|
| port | 8766 | listen port (127.0.0.1) |
| pythonPath | empty (use `python` on PATH) | absolute path to python.exe if needed |
| modelDir | empty (= `<dataDir>/models/bge-onnx`) | where the model is |
| autoStart | true | start the service with the World |

## Tool

- `embed_status`: is the service up, is the port reachable, what dimension.

## Quick test

```bash
curl http://127.0.0.1:8766/health

curl -X POST http://127.0.0.1:8766/v1/embeddings \
  -H "Content-Type: application/json" \
  -d '{"input": "hello world"}'
```

## Notes

- The process lives and dies with the World.
- If it is down, the Memory world silently falls back to BM25 keyword search.
- Memory footprint: ~200–600 MB (Python + onnxruntime).

## License

MIT
