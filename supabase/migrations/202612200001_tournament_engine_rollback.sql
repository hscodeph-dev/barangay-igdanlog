-- Rollback for 202612200001_tournament_engine.sql (table columns are kept: they are harmless)
begin;
drop function if exists public.tournament_record_result(uuid, integer, integer, text);
drop function if exists public.tournament_generate_bracket(uuid);
drop function if exists public.tournament_player_save(uuid, uuid, uuid, text, text);
drop function if exists public.tournament_team_save(uuid, uuid, text, integer);
drop function if exists public.tournament_seed_order(integer);
drop function if exists public.tournament_assert_editable(uuid);
drop function if exists public.tournament_manage_ok(uuid, text);
drop policy if exists tournament_players_staff_read on public.tournament_players;
drop policy if exists tournament_results_approver_read on public.tournament_results;
drop policy if exists tournament_teams_staff_read on public.tournament_teams;
drop policy if exists tournament_matches_staff_read on public.tournament_matches;
alter table public.tournament_matches drop constraint if exists tournament_matches_teams_chk;
alter table public.tournament_matches add constraint tournament_matches_check check (team_a is distinct from team_b);
commit;
