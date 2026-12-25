#!/usr/bin/env bash
# docker compose for the public-test stack, with its env file.
# The rehearsal sets WARWRIT_ENV_FILE, WARWRIT_COMPOSE_OVERLAY and COMPOSE_PROJECT_NAME.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
files=(-f "$root/compose.production.yaml")
[[ -z "${WARWRIT_COMPOSE_OVERLAY:-}" ]] || files+=(-f "$WARWRIT_COMPOSE_OVERLAY")
exec docker compose --project-directory "$root" \
  --env-file "${WARWRIT_ENV_FILE:-$root/.env.production}" "${files[@]}" "$@"
