#!/usr/bin/env bash
# Rehearses the public-test stack on this machine with throwaway secrets and a local Dex:
# build, migrate, refuse an unlisted player, admit a listed one, report, back up, restore, compare.
# Creates its own Compose project and removes only that. KEEP=1 leaves it running.
# IMAGES=<build id> reuses built images. Containers are capped at 992 MB together.
set -euo pipefail
umask 077
ops="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$ops/../.." && pwd)"
https_port="${HTTPS_PORT:-58443}"
dex_port="${DEX_PORT:-58456}"
run="rehearsal-$(date -u +%H%M%S)-$$"
work="$root/output/$run"
origin="https://localhost:$https_port"
password="$(openssl rand -hex 12)"
build_id="${IMAGES:-$run}"
caddy=caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
free_mb="$(docker run --rm --memory 32m "$caddy" free -m | awk '/^Mem/ { print $NF }')"
((free_mb >= 1500)) || { echo "Docker has $free_mb MB available; the rehearsal needs 1500." >&2; exit 1; }
mkdir -p "$work/invites" "$work/backups"

export COMPOSE_PROGRESS=quiet
export COMPOSE_PROJECT_NAME="warwrit-$run"
export WARWRIT_ENV_FILE="$work/env"
export WARWRIT_COMPOSE_OVERLAY="$work/overlay.yaml"
compose() { "$ops/compose.sh" "$@"; }
step() { printf '\n== %s\n' "$*"; }
fail() { echo "FAILED: $*" >&2; exit 1; }
cleanup() {
  status=$?
  [[ $status == 0 ]] || compose logs --no-color --tail 40 server >&2 || true
  if [[ "${KEEP:-}" == 1 ]]; then
    echo "$password" > "$work/password"
    echo "Kept $COMPOSE_PROJECT_NAME at $origin. Files, with the sign-in password: $work"
  else
    compose --profile ops down --volumes --remove-orphans
    [[ -n "${IMAGES:-}" ]] || docker image rm "warwrit-server:$run" "warwrit-web:$run" > /dev/null || true
    rm -rf "$work"
  fi
  exit "$status"
}
trap cleanup EXIT

cat > "$WARWRIT_ENV_FILE" <<ENV
BUILD_ID=$build_id
SITE_HOST=localhost
PUBLIC_ORIGIN=$origin
POSTGRES_PASSWORD=$(openssl rand -hex 24)
OIDC_ISSUER=http://127.0.0.1:$dex_port/dex
OIDC_CLIENT_ID=warwrit-rehearsal
OIDC_CLIENT_SECRET=$(openssl rand -hex 24)
INVITES_DIR=$work/invites
BACKUP_DIR=$work/backups
EDGE_SUBNET=${EDGE_SUBNET:-10.91.8.0/28}
HTTP_BIND=127.0.0.1:${HTTP_PORT:-58080}
HTTPS_BIND=127.0.0.1:$https_port
ENV
# Dex shares the server's network, so one loopback issuer URL works for the server and the browser.
cat > "$WARWRIT_COMPOSE_OVERLAY" <<OVERLAY
services:
  postgres: { mem_limit: 256m }
  proxy: { mem_limit: 128m }
  server:
    mem_limit: 512m
    ports: ['127.0.0.1:$dex_port:$dex_port']
  dex:
    image: ghcr.io/dexidp/dex@sha256:bc7cfce7c17f52864e2bb2a4dc1d2f86a41e3019f6d42e81d92a301fad0c8a1d
    command: [dex, serve, /etc/dex/config.yaml]
    network_mode: service:server
    mem_limit: 96m
    volumes: ['$work/dex.yaml:/etc/dex/config.yaml:ro']
networks:
  # Many leftover stands can use up Docker's default address pool.
  data: { ipam: { config: [{ subnet: '${DATA_SUBNET:-10.91.8.16/28}' }] } }
OVERLAY
hash="$(docker run --rm --memory 96m "$caddy" caddy hash-password --plaintext "$password")"
cat > "$work/dex.yaml" <<DEX
issuer: http://127.0.0.1:$dex_port/dex
storage: { type: memory }
web: { http: 0.0.0.0:$dex_port }
oauth2: { skipApprovalScreen: true }
enablePasswordDB: true
staticClients:
  - id: warwrit-rehearsal
    name: Warwrit rehearsal
    secret: $(sed -n 's/^OIDC_CLIENT_SECRET=//p' "$WARWRIT_ENV_FILE")
    redirectURIs: ['$origin/auth/callback']
staticPasswords:
  - { email: listed@example.test, hash: '$hash', username: listed, userID: rehearsal-listed }
  - { email: unlisted@example.test, hash: '$hash', username: unlisted, userID: rehearsal-unlisted }
DEX
echo 'Listed@example.test # rehearsal' > "$work/invites/invited-players.txt"
# The containers run as other users. These files hold only throwaway values.
chmod 755 "$work" "$work/invites"
chmod 644 "$work/dex.yaml" "$work/invites/invited-players.txt"

sql() { compose exec -T postgres psql -U warwrit -d "$1" -XAtq -v ON_ERROR_STOP=1 -c "$2" < /dev/null; }
http() { curl -sSk --max-time 20 -H 'Sec-Fetch-Mode: navigate' -H 'Accept: text/html' "$@"; }
status_of() { http -o /dev/null -w '%{http_code}' "$@"; }
# Prints the address the browser ends on after the provider's password form.
sign_in() {
  local jar="$work/$1.cookies" form
  form="$(http -L -c "$jar" -b "$jar" -o /dev/null -w '%{url_effective}' "$origin/api/auth/login")"
  http -L -c "$jar" -b "$jar" -o /dev/null -w '%{url_effective}' \
    --data-urlencode "login=$1@example.test" --data-urlencode "password=$password" "$form"
}

if [[ -z "${IMAGES:-}" ]]; then
  step 'Build the images'
  "$ops/build.sh" "$build_id"
fi
step 'Migrate an empty database and start'
compose run --rm migrate
compose up -d --wait --wait-timeout 120
[[ "$(status_of "$origin/api/health/ready")" == 200 ]] || fail 'server is not ready through the proxy'
[[ "$(status_of "$origin/")" == 200 ]] || fail 'the game page is not served'
[[ "$(status_of "$origin/assets/missing.js")" == 404 ]] || fail 'a missing asset must be 404'
[[ "$(status_of "$origin/api/auth/local-companies")" == 404 ]] || fail 'quick login is reachable'
compose exec -T server node --input-type=module -e "
  const { renderCartographyTile } = await import('/app/apps/server/dist/world-lab/cartography-raster.js');
  const grid = { columns: 1, rows: 1, cellSizeFp: 4608, origin: { xFp: -2304, zFp: -1536 } };
  const sheet = { width: 4608, height: 3072, fpPerPixel: 1 };
  const tile = await renderCartographyTile({ tileX: 0, tileY: 0, sheet, grid, knownBits: Uint8Array.of(255) });
  if (!(tile?.length > 1000)) process.exit(1);" < /dev/null || fail 'the image cannot draw the map'

step 'Refuse an unlisted player, admit a listed one'
[[ "$(sign_in unlisted)" == "$origin/?login=closed" ]] || fail 'the unlisted player was not refused'
[[ "$(sql warwrit 'select count(*) from identity_accounts')" == 0 ]] || fail 'refusal created an account'
[[ "$(sign_in listed)" == "$origin/auth/session" ]] || fail 'the listed player was not admitted'
[[ "$(status_of -b "$work/listed.cookies" "$origin/api/auth/session")" == 200 ]] || fail 'no session'
[[ "$(sql warwrit 'select count(*) from identity_accounts')" == 1 ]] || fail 'expected one account'
[[ "$(status_of -b "$work/listed.cookies" -H "Origin: $origin" -H 'Content-Type: application/json' \
  -d "{\"text\":\"$run\",\"screen\":\"start\",\"buildId\":\"$run\"}" "$origin/api/feedback")" == 204 ]] ||
  fail 'feedback was not accepted'

step 'Back up, restore into a second database, compare'
dump="$("$ops/backup.sh")"
grep -q "\"text\":\"$run\"" "$work/backups/player-reports.jsonl" || fail 'feedback was not collected'
"$ops/restore.sh" "$dump" warwrit_restore
if "$ops/restore.sh" "$dump" warwrit_restore; then fail 'restore overwrote a filled database'; fi
for database in warwrit warwrit_restore; do
  sql "$database" "$(cat "$ops/row-counts.sql")" > "$work/$database.rows"
done
diff "$work/warwrit.rows" "$work/warwrit_restore.rows" || fail 'row counts differ'
echo "Dump $(du -h "$dump" | cut -f1), $(wc -l < "$work/warwrit.rows" | tr -d ' ') tables with equal row counts."

step 'Idle size'
docker images --format '{{.Repository}} {{.Size}}' --filter "reference=warwrit-*:$build_id"
# shellcheck disable=SC2046
docker stats --no-stream --format '{{.Name}} {{.MemUsage}} {{.CPUPerc}}' $(compose ps -q)
echo; echo 'Rehearsal passed.'
