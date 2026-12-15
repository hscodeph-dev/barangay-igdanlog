#!/bin/bash
# Runs every database test in order on a fresh local PostgreSQL database.
# Needs PostgreSQL installed and a server running. Run from the repo root.
set -e
cd "$(dirname "$0")/../.."
step() { su postgres -c "psql -q -d hero_test -v ON_ERROR_STOP=1 -f $1" >/dev/null 2>&1 && echo "applied $1" || { echo "FAILED $1"; exit 1; }; }
tests() { su postgres -c "psql -q -d hero_test -v ON_ERROR_STOP=1 -f $1" 2>&1 | grep -E "PASS|FAIL|ERROR|ALL " | sed 's/^psql:[^ ]* //; s/NOTICE:  //'; }

su postgres -c "psql -q -c 'drop database if exists hero_test' -c 'create database hero_test'"
su postgres -c "psql -q -d hero_test -v ON_ERROR_STOP=1 -f tests/db/hero_setup_stubs.sql"
step supabase/migrations/202612300001_hero_cms.sql
tests tests/db/hero_tests.sql
step supabase/migrations/202612310001_text_sections_cms.sql
tests tests/db/text_tests.sql
step supabase/migrations/202612320001_quick_access_cms.sql
su postgres -c "psql -q -d hero_test -v ON_ERROR_STOP=1 -f tests/db/list_setup_stubs.sql" >/dev/null 2>&1
step supabase/migrations/202612330001_home_lists_cms.sql
step supabase/migrations/202612340001_publish_visibility_fix.sql
step supabase/migrations/202612350001_quick_icon_upload.sql
step supabase/migrations/202612360001_stats_emergency_lists.sql
step supabase/migrations/202612370001_emergency_text.sql
tests tests/db/quick_access_tests.sql
tests tests/db/list_tests.sql
tests tests/db/stats_emergency_tests.sql
