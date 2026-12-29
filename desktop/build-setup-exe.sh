#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$ROOT_DIR/desktop/staging"

echo "1/4 Limpando staging..."
rm -rf "$STAGE" "$ROOT_DIR/installers"
mkdir -p "$STAGE/app-server" "$STAGE/app-dist" "$ROOT_DIR/installers"

echo "2/4 Gerando frontend (dist/) e servidor embutido (server.mjs)..."
(cd "$ROOT_DIR" && npm run build >/dev/null)
(cd "$ROOT_DIR" && npx esbuild server.ts --bundle --platform=node --format=esm --target=node20 --external:vite --outfile="$STAGE/app-server/server.mjs" --banner:js="import { createRequire as __tntxkCreateRequire } from 'module'; const require = __tntxkCreateRequire(import.meta.url);" >/dev/null)

# Copia dist/ excluindo screenshots temporários de chat (assets/aistudio)
cp -a "$ROOT_DIR/dist/." "$STAGE/app-dist/"
rm -rf "$STAGE/app-dist/assets/aistudio" "$STAGE/app-dist/downloads"

echo "3/4 Compilando TnTxkLauncher.exe (stub silencioso)..."
(cd "$ROOT_DIR/desktop" && makensis -V2 tntxk-stub.nsi)

echo "4/4 Compilando TnTxkLauncher-2.3.32-setup.exe (instalador PT-BR completo)..."
(cd "$ROOT_DIR/desktop" && makensis -V2 setup-tntxk.nsi)

rm -rf "$STAGE"
ls -lh "$ROOT_DIR/installers/"
