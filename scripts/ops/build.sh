#!/usr/bin/env bash
# Builds both images on a workstation or CI, never on the game VM. Needs about 1.5 GB free on the
# host for the web files and about 1 GB free in Docker for the server image.
# Usage: build.sh <build id, the short commit SHA>. For an Intel VM: DOCKER_DEFAULT_PLATFORM=linux/amd64.
set -euo pipefail
build_id="${1:?Usage: build.sh <build id>}"
[[ "$build_id" =~ ^[A-Za-z0-9._-]{1,64}$ ]] || { echo 'Invalid build id.' >&2; exit 2; }
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
web="$PWD/output/release/web"

free_mb="$(DOCKER_DEFAULT_PLATFORM= docker run --rm --memory 32m caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 \
  free -m | awk '/^Mem/ { print $NF }')"
if ((free_mb < 1000)); then
  echo "Docker has $free_mb MB available. The build could kill other containers; free 1000 MB first." >&2
  exit 1
fi

pnpm --filter @warwrit/protocol build
# These values win over any local .env file. Source maps stay out of the public site.
(cd apps/web && NODE_ENV=production VITE_BUILD_ID="$build_id" VITE_API_BASE_URL=/api VITE_COMBAT_LAB=0 \
  NODE_OPTIONS=--max-old-space-size=768 pnpm exec vite build --sourcemap false --emptyOutDir --outDir "$web")
if grep -rlE '/dev/playground/api|https?://(127\.0\.0\.1|localhost):[0-9]' "$web" --include='*.js'; then
  echo 'The web build contains a developer entry or a local address.' >&2
  exit 1
fi
docker build --target server --build-arg "BUILD_ID=$build_id" -t "warwrit-server:$build_id" .
docker build --target web -t "warwrit-web:$build_id" .
