#!/usr/bin/env bash
# Same pipeline as CI/Vercel: check + test + build, then a local preview (--no-preview to skip).
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || pnpm install
pnpm check
pnpm test
pnpm build
[ "${1:-}" = "--no-preview" ] || exec pnpm preview --host
