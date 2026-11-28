#!/usr/bin/env bash
# Local dev server with hot reload: http://localhost:4321 (also reachable from the phone on the same Wi-Fi).
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || pnpm install
exec pnpm astro dev --host
