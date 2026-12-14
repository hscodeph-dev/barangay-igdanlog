#!/bin/bash
set -e
cd /home/claude/barangay-igdanlog
su postgres -c "psql -q -c 'drop database if exists hero_test' -c 'create database hero_test'"
su postgres -c "psql -q -d hero_test -v ON_ERROR_STOP=1 -f tests/db/hero_setup_stubs.sql"
su postgres -c "psql -q -d hero_test -v ON_ERROR_STOP=1 -f supabase/migrations/202612300001_hero_cms.sql" >/dev/null 2>&1
echo "migration applied"
su postgres -c "psql -q -d hero_test -v ON_ERROR_STOP=1 -f tests/db/hero_tests.sql" 2>&1 | grep -E "PASS|FAIL|ERROR|ALL TESTS" | sed 's/^psql:[^ ]* //; s/NOTICE:  //'
