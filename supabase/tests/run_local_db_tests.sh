#!/usr/bin/env bash
# Runs the Phase 16.2.2 database tests on a LOCAL PostgreSQL (version 15 or newer).
# For developers only. It never touches Supabase. On Windows use WSL or Docker.
#
# Run it from your PROJECT root, after copying this package into the project, so that
# supabase/migrations contains ALL your migrations (the earlier ones are required):
#     bash supabase/tests/run_local_db_tests.sh
# Needs psql, createdb and dropdb on PATH, and permission to create a database.
set -euo pipefail
DB="${TEST_DB_NAME:-bi_test}"
HERE="$(cd "$(dirname "$0")" && pwd)"
MIG="$HERE/../migrations"

if [[ ! -f "$MIG/202612100001_security_foundation.sql" ]]; then
  echo "ERROR: the earlier project migrations were not found in $MIG"
  echo "Copy this package into your project first, then run the script from the project root."
  exit 1
fi

run() {
  local out
  out=$(psql -v ON_ERROR_STOP=1 -q -o /dev/null "$DB" -f "$1" 2>&1) || {
    echo "$out" | grep -v NOTICE
    echo "FAILED while applying: $1"
    exit 1
  }
}

dropdb --if-exists "$DB" >/dev/null 2>&1 || true
createdb "$DB"
run "$HERE/00_supabase_stub.sql"
for f in $(ls "$MIG"/*.sql | grep -v rollback | sort); do
  if [[ "$(basename "$f")" == 202612130001_cms_foundation.sql ]]; then run "$HERE/05_legacy_data.sql"; fi
  run "$f"
done
psql -q "$DB" -f "$HERE/10_cms_tests.sql" | grep -E "FAIL|passed|^ *[0-9]+ *\|" || true
