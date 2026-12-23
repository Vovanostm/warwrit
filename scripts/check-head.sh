#!/usr/bin/env bash
# Builds, type-checks and tests HEAD from a clean export. Run it after committing part of a
# shared checkout: checks in the working tree cannot see a commit that does not build.
# Usage: pnpm check:head [vitest paths...]
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
export_dir="$(mktemp -d "${TMPDIR:-/tmp}/warwrit-head.XXXXXX")"
trap 'rm -rf "$export_dir"' EXIT
echo "Checking $(git rev-parse --short HEAD) in $export_dir"
git archive HEAD | tar -x -C "$export_dir"
cd "$export_dir"

pnpm install --frozen-lockfile --prefer-offline --ignore-scripts --silent
pnpm --filter @warwrit/protocol --filter @warwrit/game-core --filter @warwrit/testkit run build
pnpm typecheck
if (($#)); then pnpm exec vitest run "$@"; fi
