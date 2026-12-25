#!/usr/bin/env bash
# Adds new tester feedback and client errors from the server log to $BACKUP_DIR/player-reports.jsonl.
# Recreating the server container deletes its log, so backup.sh runs this before every update.
set -euo pipefail
umask 077
ops="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_file="${WARWRIT_ENV_FILE:-$ops/../../.env.production}"
directory="${BACKUP_DIR:-$(sed -n 's/^BACKUP_DIR=//p' "$env_file" | tail -1)}"
[[ -n "$directory" ]] || { echo 'BACKUP_DIR is not set.' >&2; exit 2; }
reports="$directory/player-reports.jsonl"
touch "$reports"
trap 'rm -f "$reports.partial"' EXIT
{
  cat "$reports"
  "$ops/compose.sh" logs --no-color --no-log-prefix server |
    { grep -E '"event":"(player\.feedback|client\.error)"' || true; }
} | sort -u > "$reports.partial"
mv "$reports.partial" "$reports"
