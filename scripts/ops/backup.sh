#!/usr/bin/env bash
# Writes one compressed, verified dump, then deletes dumps older than KEEP_DAYS (14).
# Also saves tester reports, which otherwise live only in the container log.
set -euo pipefail
umask 077
ops="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_file="${WARWRIT_ENV_FILE:-$ops/../../.env.production}"
setting() { sed -n "s/^$1=//p" "$env_file" | tail -1; }
directory="${BACKUP_DIR:-$(setting BACKUP_DIR)}"
keep_days="${KEEP_DAYS:-14}"
[[ -n "$directory" ]] || { echo 'BACKUP_DIR is not set.' >&2; exit 2; }
[[ "$keep_days" =~ ^[1-9][0-9]*$ ]] || { echo 'KEEP_DAYS must be a positive number.' >&2; exit 2; }
mkdir -p "$directory"

target="$directory/warwrit-$(date -u +%Y%m%dT%H%M%SZ)-$(setting BUILD_ID).dump"
partial="$target.partial"
trap 'rm -f "$partial"' EXIT
"$ops/compose.sh" exec -T postgres \
  pg_dump -U warwrit -d warwrit --format=custom --compress=6 > "$partial"
"$ops/compose.sh" exec -T postgres pg_restore --list < "$partial" > /dev/null
mv "$partial" "$target"
find "$directory" -maxdepth 1 -name 'warwrit-*.dump' -mtime "+$keep_days" -delete
BACKUP_DIR="$directory" "$ops/collect-reports.sh"
echo "$target"
