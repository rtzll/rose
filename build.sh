#!/bin/sh
set -eu
cd "$(dirname "$0")"
for path in /opt/homebrew/opt/lld@22/bin /opt/homebrew/opt/llvm@22/bin; do
    if [ -d "$path" ]; then PATH="$path:$PATH"; fi
done
blood build . --target wasm32-unknown-unknown --emit cdylib --release --opt=s -o rose.wasm
node pack.mjs
