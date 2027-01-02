#!/usr/bin/env bash
# Run once after creating a fresh worktree (e.g. by JetBrains Air):
# the factory needs node_modules, which git does not track.
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm install --frozen-lockfile
