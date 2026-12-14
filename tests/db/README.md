# Hero CMS database tests (Phase 16.2.4)

These tests run the hero migration on a local PostgreSQL 16 server with small stand-ins for
Supabase's `auth`, `storage` and permission functions. They check the rules inside the database:
anonymous access, MFA, permission, link and image validation, publish, revisions, restore and the
unpublish trigger.

They do not replace testing on the real Supabase project.

Run from the repo root on Linux or WSL with PostgreSQL installed:

    bash tests/db/run-hero-tests.sh

Expected: no FAIL or ERROR lines, and a final line "ALL TESTS COMPLETED".
