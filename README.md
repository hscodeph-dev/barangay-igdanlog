# Phase 16.2.1 - Audit and Compatibility (documentation only)

This package changes **no application code**. It contains:

- `docs/PHASE_16_2_1_AUDIT.md` - the audit report and the plan for 16.2.2 to 16.2.15.
- `supabase/audit/phase_16_2_1_schema_audit.sql` - 14 read-only queries to check your real Supabase database.

## How to use

1. Copy the two files into your project (they do not overwrite anything).
2. Open Supabase, SQL Editor, paste the audit script and run **one numbered block at a time** (select it, press Run).
3. Send me the results of blocks 1 to 5, 7 and 14, or any block that looks wrong.

## Rollback

Delete the two files. Nothing else was changed.
