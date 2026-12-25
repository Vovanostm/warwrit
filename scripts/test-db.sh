#!/usr/bin/env bash
# Run database tests against a disposable PostgreSQL that cannot exhaust Docker.
#
#   scripts/test-db.sh <slot 1-9> [vitest arguments]   start if needed, then test
#   scripts/test-db.sh <slot 1-9> stop                 remove this slot's container
#
# Each concurrent writer takes its own slot, so runs never share a database.
# Data stays on disk under a memory cap: an uncapped or tmpfs database has
# starved Docker and killed unrelated containers.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

slot=${1:-}
[[ $slot =~ ^[1-9]$ ]] || { sed -n '2,9s/^# \{0,1\}//p' "$0" >&2; exit 2; }
shift
name="warwrit-test-db-$slot"
port="5600$slot"

if [[ ${1:-} == stop ]]; then
  docker rm --force --volumes "$name"
  exit
fi

if [[ $(docker inspect --format '{{.State.Running}}' "$name" 2>/dev/null) != true ]]; then
  docker rm --force --volumes "$name" >/dev/null 2>&1 || true
  docker run --detach --name "$name" --memory 700m --publish "127.0.0.1:$port:5432" \
    --env POSTGRES_USER=warwrit --env POSTGRES_PASSWORD=warwrit --env POSTGRES_DB=warwrit \
    postgres:17-alpine -c fsync=off -c full_page_writes=off -c synchronous_commit=off \
    -c max_wal_size=512MB >/dev/null
fi
for _ in $(seq 60); do
  # TCP, not the socket: the image restarts once after creating the role.
  docker exec "$name" pg_isready --quiet --host 127.0.0.1 --username warwrit && break
  sleep 0.5
done

[[ $# -gt 0 ]] || { echo "ready: postgres://warwrit:warwrit@127.0.0.1:$port/warwrit"; exit; }
mkdir -p output
log="output/test-db-$slot.log"
status=0
DATABASE_URL="postgres://warwrit:warwrit@127.0.0.1:$port/warwrit" \
  pnpm exec vitest run --mode integration "$@" >"$log" 2>&1 || status=$?
grep -vE '^\{"level"' "$log" | grep -E ' Tests |^ +×|AssertionError|Serialized Error' | cut -c1-200 || true
# A remote runner takes its log away, so its own output must name the reason.
if [[ -n ${CI:-} && $status -ne 0 ]]; then grep -v '^{"level"' "$log" | tail -200; fi
echo "exit $status, full log $log"
exit "$status"
