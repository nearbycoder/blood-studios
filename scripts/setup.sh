#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
  ""|--neutts) ;;
  *) echo "Usage: bash scripts/setup.sh [--neutts]" >&2; exit 2 ;;
esac
mkdir -p .tools
if [ ! -x .tools/audio/bin/python ]; then
  python_bin=${PYTHON:-}
  if [ -z "$python_bin" ]; then
    for bin in python3.12 python3.11 python3.13 python3; do
      if command -v "$bin" >/dev/null && "$bin" -c 'import sys; assert (3, 10) <= sys.version_info < (3, 14)' 2>/dev/null; then
        python_bin=$bin
        break
      fi
    done
  fi
  if [ -z "$python_bin" ]; then
    echo 'Set PYTHON to a Python 3.10–3.13 executable with venv support. We test with 3.12.' >&2
    exit 1
  fi
  "$python_bin" -m venv .tools/audio
fi
.tools/audio/bin/python -m pip install -r requirements.txt
.tools/audio/bin/python scripts/models.py kokoro
if [ "${1:-}" = "--neutts" ]; then
  .tools/audio/bin/python -m pip install neutts==2.0.0
  .tools/audio/bin/python scripts/models.py neutts
fi
if ! command -v llama-completion >/dev/null && [ ! -x .tools/llama/llama-completion ]; then
  if [ "$(uname -sm)" != "Linux x86_64" ]; then
    echo 'Install llama.cpp with llama-completion on PATH first.' >&2
    exit 1
  fi
  curl -fLsS --retry 3 https://github.com/ggml-org/llama.cpp/releases/download/b13639/llama-b13639-bin-ubuntu-vulkan-x64.tar.gz -o .tools/llama.tar.gz
  echo '41fb35ce093b57503df3c45a373c0ea5cdea5656d081836c65f345e6a981b703  .tools/llama.tar.gz' | sha256sum -c -
  mkdir -p .tools/llama
  tar -xzf .tools/llama.tar.gz -C .tools/llama --strip-components 1
fi
.tools/audio/bin/python scripts/models.py writer
