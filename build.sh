#!/bin/sh
set -eu
cd "$(dirname "$0")"
for dir in /opt/homebrew/opt/lld@22/bin /opt/homebrew/opt/llvm@22/bin; do
    if [ -d "$dir" ]; then PATH="$dir:$PATH"; fi
done
blood build . --target wasm32-unknown-unknown --emit cdylib --release --opt=s --lto=full -o rose.wasm
node pack.mjs
