"""Local OpenAI-compatible embedding server (ONNX backend).

CPU only. Uses the int8-quantized ONNX export of BGE-small-zh-v1.5
(Xenova/bge-small-zh-v1.5), ~23 MB on disk, no torch needed.

  set EMB_MODEL=<model dir>   (contains model_quantized.onnx + tokenizer files)
  set EMB_PORT=8766           (optional)
  python server.py

  POST /v1/embeddings  {"model": "...", "input": "text" | ["a","b"]}
  GET  /health -> {"ok": true, "model": "...", "dim": 512}

Requirements: pip install onnxruntime numpy transformers
"""

import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
import onnxruntime as ort
from transformers import AutoTokenizer

MODEL_DIR = os.environ.get("EMB_MODEL") or os.path.join(os.getcwd(), "models", "bge-onnx")
ONNX_FILE = os.path.join(MODEL_DIR, "model_quantized.onnx")
PORT = int(os.environ.get("EMB_PORT", "8766"))
HOST = os.environ.get("EMB_HOST", "127.0.0.1")
MAX_LEN = 512

_lock = threading.Lock()
_tok = None
_sess = None
_input_names = []
_dim = 0


def load():
    global _tok, _sess, _input_names, _dim
    print("[embed] dir=%s" % MODEL_DIR, flush=True)
    t0 = time.time()
    _tok = AutoTokenizer.from_pretrained(MODEL_DIR)
    so = ort.SessionOptions()
    so.intra_op_num_threads = max(1, (os.cpu_count() or 4) // 2)
    _sess = ort.InferenceSession(ONNX_FILE, so, providers=["CPUExecutionProvider"])
    _input_names = [i.name for i in _sess.get_inputs()]
    out_shape = _sess.get_outputs()[0].shape
    try:
        _dim = int(out_shape[-1])
    except Exception:
        _dim = 512
    print("[embed] ready in %.1fs inputs=%s dim=%d" % (time.time() - t0, _input_names, _dim), flush=True)


def encode(texts):
    with _lock:
        batch = _tok(
            texts,
            padding=True,
            truncation=True,
            max_length=MAX_LEN,
            return_tensors="np",
        )
        feed = {}
        for name in _input_names:
            if name in batch:
                feed[name] = batch[name].astype(np.int64)
        out = _sess.run(None, feed)[0]
        mask = batch["attention_mask"].astype(np.float32)[..., None]
        summed = (out * mask).sum(axis=1)
        counts = np.clip(mask.sum(axis=1), 1e-9, None)
        vecs = summed / counts
        norms = np.linalg.norm(vecs, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        vecs = vecs / norms
    return vecs.astype(np.float32).tolist()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        if args and str(args[0]).startswith(("4", "5")):
            sys.stderr.write("[embed] %s\n" % (fmt % args))

    def _send(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith("/health"):
            self._send(200, {"ok": True, "model": MODEL_DIR, "dim": _dim})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        if not (self.path.startswith("/v1/embeddings") or self.path.startswith("/embeddings")):
            self._send(404, {"error": "not found"})
            return
        try:
            n = int(self.headers.get("Content-Length") or 0)
            req = json.loads(self.rfile.read(n) or b"{}")
        except Exception as exc:
            self._send(400, {"error": "bad json: %s" % exc})
            return

        inp = req.get("input")
        if isinstance(inp, str):
            texts = [inp]
        elif isinstance(inp, list) and inp and all(isinstance(x, str) for x in inp):
            texts = inp
        else:
            self._send(400, {"error": "input must be a string or an array of strings"})
            return

        try:
            vecs = encode(texts)
        except Exception as exc:
            self._send(500, {"error": "encode failed: %s" % exc})
            return

        self._send(
            200,
            {
                "object": "list",
                "model": "bge-small-zh-v1.5-onnx",
                "data": [{"object": "embedding", "index": i, "embedding": v} for i, v in enumerate(vecs)],
                "usage": {"prompt_tokens": sum(len(t) for t in texts), "total_tokens": sum(len(t) for t in texts)},
            },
        )


def main():
    load()
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    print("[embed] listening http://%s:%d/v1/embeddings" % (HOST, PORT), flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
