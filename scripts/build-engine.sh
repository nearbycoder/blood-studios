#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/.tools/blood/bin:$HOME/.blood/bin:$PATH"
cd engine
blood test
blood build engine --emit cdylib --target wasm32-unknown-unknown --release -o ../public/engine.wasm
chmod 644 ../public/engine.wasm
