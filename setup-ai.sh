#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .models
hash=ebfd42b196c529c3b692c549585e62cc6e817b5a5aff8375b3724cdfbafa651a
file=.models/qwen3.gguf
if ! echo "$hash  $file" | sha256sum -c --status; then
  token=$(curl -fsS 'https://auth.docker.io/token?service=registry.docker.io&scope=repository:ai/qwen3:pull' | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])')
  echo "header = \"Authorization: Bearer $token\"" | curl --config - --retry 3 -fsSL "https://registry-1.docker.io/v2/ai/qwen3/blobs/sha256:$hash" -o "$file.part"
  echo "$hash  $file.part" | sha256sum -c
  mv "$file.part" "$file"
fi
docker pull ghcr.io/ggml-org/llama.cpp@sha256:bb30a85b3f1963cb1b731c0dc989a6762a5e9cfbb19005796aa0ee9cd8e01ba1
