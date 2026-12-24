#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="$HOME/.cargo/bin:$HOME/.local/node/bin:$PATH"

echo "1/3 Compilando sintetizador Rust (WASM)..."
(cd "$ROOT_DIR/synth-wasm" && cargo build --release --target wasm32-unknown-unknown)
cp "$ROOT_DIR/synth-wasm/target/wasm32-unknown-unknown/release/gesture_synth_wasm.wasm" \
   "$ROOT_DIR/frontend/public/synth.wasm"

echo "2/3 Compilando frontend TypeScript..."
(cd "$ROOT_DIR/frontend" && npm run build)

echo "3/3 Iniciando backend Rust (Axum) en http://localhost:3000 ..."
cd "$ROOT_DIR/backend"
exec cargo run --release
