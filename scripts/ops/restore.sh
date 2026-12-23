#!/usr/bin/env bash
# Restores a dump into a separate, empty database. Never writes into one that has tables.
# Usage: restore.sh <dump file> [database, default warwrit_restore]
set -euo pipefail
ops="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
dump="${1:?Usage: restore.sh <dump file> [database]}"
database="${2:-warwrit_restore}"
[[ -s "$dump" ]] || { echo "No dump at $dump." >&2; exit 2; }
[[ "$database" =~ ^[a-z][a-z0-9_]{0,62}$ ]] || { echo 'Invalid database name.' >&2; exit 2; }
query() { "$ops/compose.sh" exec -T postgres psql -U warwrit -d "$1" -XAtq -v ON_ERROR_STOP=1 -c "$2" < /dev/null; }

if [[ "$(query postgres "select count(*) from pg_database where datname = '$database'")" == 0 ]]; then
  query postgres "create database $database"
fi
relations="$(query "$database" "select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'")"
if [[ "$relations" != 0 ]]; then
  echo "Database $database already holds $relations tables or indexes. Nothing was changed." >&2
  exit 1
fi
"$ops/compose.sh" exec -T postgres \
  pg_restore -U warwrit -d "$database" --no-owner --exit-on-error --single-transaction < "$dump"
echo "Restored into $database."
