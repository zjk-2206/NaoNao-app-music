@echo off
setlocal
cd /d "%~dp0"

echo 1/3 Compilando sintetizador Rust (WASM)...
pushd synth-wasm
cargo build --release --target wasm32-unknown-unknown || exit /b 1
popd
copy /Y synth-wasm\target\wasm32-unknown-unknown\release\gesture_synth_wasm.wasm frontend\public\synth.wasm >nul

echo 2/3 Compilando frontend TypeScript...
pushd frontend
call npm run build || exit /b 1
popd

echo 3/3 Iniciando backend Rust (Axum) en http://localhost:3000 ...
pushd backend
cargo run --release
popd
