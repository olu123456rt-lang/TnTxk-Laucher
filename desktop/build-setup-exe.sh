#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$ROOT_DIR/desktop/staging"
VENDOR="$ROOT_DIR/desktop/vendor"

echo "1/5 Verificando motor Node.js 20 para Windows..."
mkdir -p "$VENDOR"
if [ ! -f "$VENDOR/node.exe" ]; then
  TMP_ZIP="$(mktemp /tmp/node-win-XXXXXX.zip)"
  curl -sSL "https://nodejs.org/dist/v20.18.3/node-v20.18.3-win-x64.zip" -o "$TMP_ZIP"
  unzip -j -o "$TMP_ZIP" "node-v20.18.3-win-x64/node.exe" -d "$VENDOR" >/dev/null
  rm -f "$TMP_ZIP"
fi

echo "2/5 Limpando staging..."
rm -rf "$STAGE" "$ROOT_DIR/installers"
mkdir -p "$STAGE/app-server" "$STAGE/app-dist" "$ROOT_DIR/installers"

echo "3/5 Gerando frontend (dist/) e servidor embutido (server.mjs)..."
(cd "$ROOT_DIR" && npm run build >/dev/null)
(cd "$ROOT_DIR" && npx esbuild server.ts --bundle --platform=node --format=esm --target=node20 --external:vite --outfile="$STAGE/app-server/server.mjs" --banner:js="import { createRequire as __tntxkCreateRequire } from 'module'; const require = __tntxkCreateRequire(import.meta.url);" >/dev/null)

# Copia dist/ excluindo screenshots temporários de chat (assets/aistudio)
cp -a "$ROOT_DIR/dist/." "$STAGE/app-dist/"
rm -rf "$STAGE/app-dist/assets/aistudio" "$STAGE/app-dist/downloads"

echo "4/5 Compilando TnTxkLauncher.exe (stub silencioso sem janela preta)..."
(cd "$ROOT_DIR/desktop" && makensis -V2 tntxk-stub.nsi)

echo "5/5 Compilando TnTxkLauncher-2.3.33-setup.exe (com Node.js 20 embutido)..."
(cd "$ROOT_DIR/desktop" && makensis -V2 setup-tntxk.nsi)

rm -rf "$STAGE"
ls -lh "$ROOT_DIR/installers/"
