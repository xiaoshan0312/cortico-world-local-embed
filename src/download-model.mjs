#!/usr/bin/env node
// 下 bge-small-zh-v1.5 的 ONNX 量化版（Xenova 导出），约 23 MB。
//   node src/download-model.mjs [目标目录]
// 默认下到 models/bge-onnx（相对当前目录）。
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const REPO = 'Xenova/bge-small-zh-v1.5';
const BASES = [
  'https://huggingface.co',
  'https://hf-mirror.com',
];
const FILES = [
  ['onnx/model_quantized.onnx', 'model_quantized.onnx'],
  ['tokenizer.json', 'tokenizer.json'],
  ['tokenizer_config.json', 'tokenizer_config.json'],
  ['vocab.txt', 'vocab.txt'],
];

const target = resolve(process.argv[2] || 'models/bge-onnx');
mkdirSync(target, { recursive: true });

for (const [remote, local] of FILES) {
  const out = join(target, local);
  if (existsSync(out) && statSync(out).size > 0) {
    console.log(`已有 ${local}`);
    continue;
  }
  let ok = false;
  for (const base of BASES) {
    const url = `${base}/${REPO}/resolve/main/${remote}`;
    try {
      const r = await fetch(url, { redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 16) throw new Error('内容太小');
      writeFileSync(out, buf);
      console.log(`下好了 ${local} (${(buf.length / 1048576).toFixed(1)} MB) ← ${base}`);
      ok = true;
      break;
    } catch (e) {
      console.log(`${base} 失败：${e.message}`);
    }
  }
  if (!ok) {
    console.log(`⚠ ${local} 没下成。可以手动从 https://huggingface.co/${REPO} 拿（放 ${target}）。`);
    process.exitCode = 1;
  }
}
console.log(`模型目录：${target}`);
