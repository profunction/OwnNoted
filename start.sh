#!/bin/bash
set -eu
cd "$(dirname "$0")"
if ! docker inspect ownnoted-model >/dev/null 2>&1; then
  docker run -d --name ownnoted-model -p 127.0.0.1:18081:8080 -v "$PWD/.models:/models:ro" ghcr.io/ggml-org/llama.cpp@sha256:bb30a85b3f1963cb1b731c0dc989a6762a5e9cfbb19005796aa0ee9cd8e01ba1 -m /models/qwen3.gguf -c 4096 -t 4 -np 1 --host 0.0.0.0 --port 8080
else
  docker start ownnoted-model
fi
curl --retry 15 --retry-delay 2 --retry-all-errors -fsS http://127.0.0.1:18081/health
exec python3 server.py
