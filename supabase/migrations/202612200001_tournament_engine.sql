-- ============================================================================
-- Phase 16.2.7 part 2 - Tournament engine (additive)
--
-- Rules enforced in the database (all in one transaction per call):
--  * Teams and players can be changed only while the tournament is planned or registration is open,
--    and before any bracket exists. Players' private contact details are never shown publicly.
--  * Brackets: single elimination and double elimination need 2/4/8/16/32 teams (double: 4 or more);
--    round robin needs 2 or more. Seeds decide the first-round pairings (standard seeding).
--  * Results: both teams must be known; scores are whole numbers from 0 to 999; ties are refused;
--    winners move on to their next match, and losers drop to the losers bracket where there is one.
--  * Corrections: a reason is required. A correction that changes the winner is refused if the match
--    that the winner (or loser) fed into already has a result: correct that match first.
--  * Every result and correction is kept in tournament_results (correction history).
--  * Recording results and building brackets: approvers of the SK scope only (SK Admin, Super Admin).
--  * Managing teams and players: drafters who are approvers, or the tournament's creator.
--
-- ROLLBACK: 202612200001_tournament_engine_rollback.sql
-- ============================================================================
begin;

alter table public.tournament_matches add column if not exists next_loser_match_id uuid references public.tournament_matches(id);
alter table public.tournament_matches add column if not exists next_loser_slot text check (next_loser_slot in ('a','b'));

-- A match whose teams are not known yet has empty slots: the old check rejected that.
-- The rule is now: two different teams, once both are known.
do $$ declare c record; begin
  for c in select conname from pg_constraint
           where conrelid = 'public.tournament_matches'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%team_a%' and pg_get_constraintdef(oid) ilike '%distinct%' loop
    execute format('alter table public.tournament_matches drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.tournament_matches drop constraint if exists tournament_matches_teams_chk;
alter table public.tournament_matches add constraint tournament_matches_teams_chk
  check (team_a is null or team_b is null or team_a <> team_b);

-- Staff can see teams and matches of drafts they are allowed to see (visitors still see published only).
drop policy if exists tournament_teams_staff_read on public.tournament_teams;
create policy tournament_teams_staff_read on public.tournament_teams for select to authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and public.cms_can_read('tournaments', t.created_by, null)));
drop policy if exists tournament_matches_staff_read on public.tournament_matches;
create policy tournament_matches_staff_read on public.tournament_matches for select to authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and public.cms_can_read('tournaments', t.created_by, null)));

-- ---------------------------------------------------------------- helpers
create or replace function public.tournament_manage_ok(p_tournament uuid, p_level text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare v_creator uuid; v_status text;
begin
  select created_by, status into v_creator, v_status from public.tournaments where id = p_tournament;
  if not found then return false; end if;
  if p_level = 'approve' then return public.cms_can('tournaments', 'approve', null); end if;
  return public.cms_can('tournaments', 'draft', null)
     and (public.cms_can('tournaments', 'approve', null) or v_creator = auth.uid());
end $$;

create or replace function public.tournament_assert_editable(p_tournament uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
declare v_status text;
begin
  select status into v_status from public.tournaments where id = p_tournament;
  if v_status is null then raise exception 'Record not found'; end if;
  if v_status not in ('planned', 'registration_open') then
    raise exception 'Teams and players can only be changed before the tournament starts';
  end if;
  if exists (select 1 from public.tournament_matches where tournament_id = p_tournament) then
    raise exception 'Teams and players are locked once the bracket has been created';
  end if;
end $$;

-- ---------------------------------------------------------------- teams and players
create or replace function public.tournament_team_save(p_tournament uuid, p_team uuid, p_name text, p_seed integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(coalesce(p_name, '')); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.tournament_manage_ok(p_tournament, 'draft') then raise exception 'Not authorized'; end if;
  perform public.tournament_assert_editable(p_tournament);
  if length(v_name) < 1 or length(v_name) > 100 then raise exception 'Team name must be 1 to 100 characters'; end if;
  if p_seed is not null and p_seed < 1 then raise exception 'Seed must be 1 or more'; end if;

  if p_team is null then
    insert into public.tournament_teams(tournament_id, name, seed) values (p_tournament, v_name, p_seed) returning id into v_id;
  else
    update public.tournament_teams set name = v_name, seed = p_seed
      where id = p_team and tournament_id = p_tournament returning id into v_id;
    if v_id is null then raise exception 'Record not found'; end if;
  end if;
  perform public.cms_log('tournament.team', v_id, jsonb_build_object('table', 'tournament_teams'));
  return v_id;
end $$;

create or replace function public.tournament_player_save(p_tournament uuid, p_team uuid, p_id uuid, p_display_name text, p_private_contact text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(coalesce(p_display_name, '')); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.tournament_manage_ok(p_tournament, 'draft') then raise exception 'Not authorized'; end if;
  perform public.tournament_assert_editable(p_tournament);
  if not exists (select 1 from public.tournament_teams where id = p_team and tournament_id = p_tournament) then
    raise exception 'Record not found';
  end if;
  if length(v_name) < 1 or length(v_name) > 100 then raise exception 'Player name must be 1 to 100 characters'; end if;
  if p_private_contact is not null and length(p_private_contact) > 120 then raise exception 'Contact must be at most 120 characters'; end if;

  if p_id is null then
    insert into public.tournament_players(tournament_id, team_id, display_name, private_contact)
      values (p_tournament, p_team, v_name, nullif(btrim(coalesce(p_private_contact, '')), ''))
      returning id into v_id;
  else
    update public.tournament_players set team_id = p_team, display_name = v_name,
      private_contact = nullif(btrim(coalesce(p_private_contact, '')), '')
      where id = p_id and tournament_id = p_tournament returning id into v_id;
    if v_id is null then raise exception 'Record not found'; end if;
  end if;
  perform public.cms_log('tournament.player', v_id, jsonb_build_object('table', 'tournament_players'));
  return v_id;
end $$;

-- ---------------------------------------------------------------- bracket generation
-- Standard seeding order for a bracket of size n (a power of two): 1 v n, 4 v 5, 2 v 7, ...
create or replace function public.tournament_seed_order(p_size integer)
returns integer[] language plpgsql immutable set search_path = '' as $$
declare
  v_order integer[] := array[1];
  v_next integer[];
  v_m integer := 1;
  x integer;
begin
  while v_m < p_size loop
    v_next := '{}';
    foreach x in array v_order loop
      v_next := v_next || array[x, 2 * v_m + 1 - x];
    end loop;
    v_order := v_next;
    v_m := v_m * 2;
  end loop;
  return v_order;
end $$;

create or replace function public.tournament_generate_bracket(p_tournament uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_format text;
  v_teams uuid[];
  v_n integer;
  v_rounds integer;
  v_order integer[];
  v_r integer;
  v_i integer;
  v_id uuid;
  v_ids uuid[];
  v_lids uuid[];
  v_count integer;
  v_arr uuid[];
  v_len integer;
  v_round integer;
  v_k integer;
  v_a uuid;
  v_b uuid;
  v_dummy uuid := '00000000-0000-0000-0000-000000000000';
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.tournament_manage_ok(p_tournament, 'approve') then raise exception 'Not authorized'; end if;
  perform public.tournament_assert_editable(p_tournament);

  select format into v_format from public.tournaments where id = p_tournament;
  select array_agg(id order by seed nulls last, name) into v_teams from public.tournament_teams where tournament_id = p_tournament;
  v_n := coalesce(cardinality(v_teams), 0);

  if v_format = 'round_robin' then
    if v_n < 2 then raise exception 'A round robin needs at least 2 teams'; end if;
    v_arr := v_teams;
    if v_n % 2 = 1 then v_arr := v_arr || v_dummy; end if;
    v_len := cardinality(v_arr);
    for v_round in 1 .. v_len - 1 loop
      for v_k in 0 .. v_len / 2 - 1 loop
        v_a := v_arr[v_k + 1];
        v_b := v_arr[v_len - v_k];
        if v_a <> v_dummy and v_b <> v_dummy then
          insert into public.tournament_matches(tournament_id, round_number, bracket_side, match_number, team_a, team_b, status)
            values (p_tournament, v_round, 'main', v_k + 1, v_a, v_b, 'scheduled');
        end if;
      end loop;
      -- circle method: keep the first team fixed, rotate the rest
      v_arr := array[v_arr[1], v_arr[v_len]] || v_arr[2 : v_len - 1];
    end loop;
    perform public.cms_log('tournament.bracket', p_tournament, jsonb_build_object('format', v_format, 'teams', v_n));
    return;
  end if;

  if v_n not in (2, 4, 8, 16, 32) then
    raise exception 'Single and double elimination need 2, 4, 8, 16 or 32 teams';
  end if;
  if v_format = 'double_elimination' and v_n < 4 then
    raise exception 'Double elimination needs 4, 8, 16 or 32 teams';
  end if;

  v_rounds := round(log(2, v_n::numeric))::integer;
  v_order := public.tournament_seed_order(v_n);
  v_ids := '{}';
  v_lids := '{}';
  v_count := 0;

  -- Winners (or the single bracket): round r has n / 2^r matches.
  for v_r in 1 .. v_rounds loop
    for v_i in 1 .. (v_n / (2 ^ v_r)::integer) loop
      v_a := null; v_b := null;
      if v_r = 1 then
        v_a := v_teams[v_order[2 * v_i - 1]];
        v_b := v_teams[v_order[2 * v_i]];
      end if;
      insert into public.tournament_matches(tournament_id, round_number, bracket_side, match_number, team_a, team_b, status)
        values (p_tournament, v_r,
                case when v_format = 'double_elimination' then 'winners' else 'main' end,
                v_i, v_a, v_b, 'scheduled')
        returning id into v_id;
      v_ids := v_ids || v_id;
      v_count := v_count + 1;
    end loop;
  end loop;
  -- winners links: match i of round r feeds match ceil(i/2) of round r+1
  update public.tournament_matches m set next_winner_match_id = n.id, next_winner_slot = case when m.match_number % 2 = 1 then 'a' else 'b' end
    from public.tournament_matches n
    where m.tournament_id = p_tournament and n.tournament_id = p_tournament
      and n.bracket_side = m.bracket_side and n.round_number = m.round_number + 1
      and n.match_number = (m.match_number + 1) / 2
      and m.bracket_side in ('main','winners');

  if v_format = 'single_elimination' then
    perform public.cms_log('tournament.bracket', p_tournament, jsonb_build_object('format', v_format, 'teams', v_n));
    return;
  end if;

  -- Losers bracket: rounds 1 .. 2(R-1). Odd rounds pair the winners of the previous round;
  -- even rounds take the losers of the next winners round as a second entrant.
  -- round j=1: n/4 matches; round j=2k: n/2^(k+1) matches; round j=2k+1: n/2^(k+2) matches.
  for v_r in 1 .. 2 * (v_rounds - 1) loop
    for v_i in 1 .. (case when v_r % 2 = 1 then v_n / (2 ^ ((v_r + 3) / 2)::integer) else v_n / (2 ^ (v_r / 2 + 1)::integer) end)::integer loop
      insert into public.tournament_matches(tournament_id, round_number, bracket_side, match_number, status)
        values (p_tournament, v_r, 'losers', v_i, 'scheduled')
        returning id into v_id;
      v_lids := v_lids || v_id;
    end loop;
  end loop;
  -- losers winners move along: odd round j -> even round j+1 same index; even round j -> odd round j+1 index ceil
  update public.tournament_matches m set next_winner_match_id = n.id, next_winner_slot = case when m.round_number % 2 = 1 then 'a' when m.match_number % 2 = 1 then 'a' else 'b' end
    from public.tournament_matches n
    where m.tournament_id = p_tournament and n.tournament_id = p_tournament
      and m.bracket_side = 'losers' and n.bracket_side = 'losers'
      and n.round_number = m.round_number + 1
      and ((m.round_number % 2 = 1 and n.match_number = m.match_number)
        or (m.round_number % 2 = 0 and n.match_number = (m.match_number + 1) / 2));
  -- losers of winners rounds drop in
  update public.tournament_matches m set next_loser_match_id = l.id, next_loser_slot = case
      when w.round_number = 1 and w.match_number % 2 = 1 then 'a'
      when w.round_number = 1 then 'b'
      else 'b' end
    from public.tournament_matches w, public.tournament_matches l
    where w.tournament_id = p_tournament and l.tournament_id = p_tournament and w.id = m.id
      and w.bracket_side = 'winners' and w.round_number < v_rounds
      and l.bracket_side = 'losers'
      and l.round_number = case when w.round_number = 1 then 1 else 2 * (w.round_number - 1) end
      and l.match_number = case when w.round_number = 1 then (w.match_number + 1) / 2 else w.match_number end;
  -- the winners final loser drops into the last losers round, and both finals feed the grand final
  update public.tournament_matches m set next_loser_match_id = l.id, next_loser_slot = 'b'
    from public.tournament_matches l
    where m.tournament_id = p_tournament and l.tournament_id = p_tournament
      and m.bracket_side = 'winners' and m.round_number = v_rounds
      and l.bracket_side = 'losers' and l.round_number = 2 * (v_rounds - 1) and l.match_number = 1;

  -- grand final
  insert into public.tournament_matches(tournament_id, round_number, bracket_side, match_number, status)
    values (p_tournament, 1, 'final', 1, 'scheduled') returning id into v_id;
  update public.tournament_matches m set next_winner_match_id = v_id, next_winner_slot = 'a'
    where m.tournament_id = p_tournament and m.bracket_side = 'winners' and m.round_number = v_rounds;
  update public.tournament_matches m set next_winner_match_id = v_id, next_winner_slot = 'b'
    where m.tournament_id = p_tournament and m.bracket_side = 'losers' and m.round_number = 2 * (v_rounds - 1) and m.match_number = 1;

  perform public.cms_log('tournament.bracket', p_tournament, jsonb_build_object('format', v_format, 'teams', v_n));
end $$;

-- ---------------------------------------------------------------- results and corrections
create or replace function public.tournament_record_result(p_match uuid, p_score_a integer, p_score_b integer, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  m record;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_winner uuid;
  v_loser uuid;
  v_round_robin boolean;
  v_next_done boolean;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select mt.*, t.format as tformat into m
    from public.tournament_matches mt join public.tournaments t on t.id = mt.tournament_id
    where mt.id = p_match for update of mt;
  if not found then raise exception 'Record not found'; end if;
  if not public.tournament_manage_ok(m.tournament_id, 'approve') then raise exception 'Not authorized'; end if;
  if m.status = 'cancelled' then raise exception 'A cancelled match cannot have a result'; end if;
  if m.team_a is null or m.team_b is null then raise exception 'Both teams must be known before a result can be recorded'; end if;
  if p_score_a is null or p_score_b is null or p_score_a < 0 or p_score_b < 0 or p_score_a > 999 or p_score_b > 999 then
    raise exception 'Scores must be whole numbers from 0 to 999';
  end if;
  if p_score_a = p_score_b then raise exception 'A match cannot end in a tie'; end if;
  if m.status = 'completed' and length(v_reason) < 3 then
    raise exception 'A reason of at least 3 characters is required to correct a result';
  end if;

  v_round_robin := m.tformat = 'round_robin';
  v_winner := case when p_score_a > p_score_b then m.team_a else m.team_b end;
  v_loser := case when p_score_a > p_score_b then m.team_b else m.team_a end;

  -- a corrected winner or loser must not have fed into a match that already has a result
  if m.status = 'completed' and (v_winner is distinct from m.winner_id) then
    if m.next_winner_match_id is not null then
      select status = 'completed' into v_next_done from public.tournament_matches where id = m.next_winner_match_id;
      if v_next_done then raise exception 'The next match already has a result. Correct that match first.'; end if;
    end if;
    if m.next_loser_match_id is not null then
      select status = 'completed' into v_next_done from public.tournament_matches where id = m.next_loser_match_id;
      if v_next_done then raise exception 'The next match already has a result. Correct that match first.'; end if;
    end if;
  end if;

  insert into public.tournament_results(match_id, recorded_by, old_score_a, old_score_b, new_score_a, new_score_b, reason)
    values (m.id, auth.uid(), m.score_a, m.score_b, p_score_a, p_score_b, coalesce(nullif(v_reason, ''), 'First result'));

  update public.tournament_matches set score_a = p_score_a, score_b = p_score_b, winner_id = v_winner, status = 'completed'
    where id = m.id;

  if not v_round_robin then
    if m.next_winner_match_id is not null then
      update public.tournament_matches set
          team_a = case when m.next_winner_slot = 'a' then v_winner else team_a end,
          team_b = case when m.next_winner_slot = 'b' then v_winner else team_b end
        where id = m.next_winner_match_id;
    end if;
    if m.next_loser_match_id is not null then
      update public.tournament_matches set
          team_a = case when m.next_loser_slot = 'a' then v_loser else team_a end,
          team_b = case when m.next_loser_slot = 'b' then v_loser else team_b end
        where id = m.next_loser_match_id;
    end if;
  end if;

  perform public.cms_log(case when m.status = 'completed' then 'tournament.correction' else 'tournament.result' end, m.id,
    jsonb_build_object('table', 'tournament_matches', 'score_a', p_score_a, 'score_b', p_score_b));
end $$;

-- ---------------------------------------------------------------- access
drop policy if exists tournament_players_staff_read on public.tournament_players;
create policy tournament_players_staff_read on public.tournament_players for select to authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and public.cms_can_read('tournaments', t.created_by, null)));
grant select on public.tournament_players to authenticated;

drop policy if exists tournament_results_approver_read on public.tournament_results;
create policy tournament_results_approver_read on public.tournament_results for select to authenticated
  using (exists (select 1 from public.tournament_matches mt join public.tournaments t on t.id = mt.tournament_id
                 where mt.id = match_id and public.cms_can('tournaments', 'approve', null)));
grant select on public.tournament_results to authenticated;

revoke all on function public.tournament_manage_ok(uuid, text), public.tournament_assert_editable(uuid),
  public.tournament_seed_order(integer), public.tournament_team_save(uuid, uuid, text, integer),
  public.tournament_player_save(uuid, uuid, uuid, text, text), public.tournament_generate_bracket(uuid),
  public.tournament_record_result(uuid, integer, integer, text) from public, anon;
grant execute on function public.tournament_team_save(uuid, uuid, text, integer) to authenticated;
grant execute on function public.tournament_player_save(uuid, uuid, uuid, text, text) to authenticated;
grant execute on function public.tournament_generate_bracket(uuid) to authenticated;
grant execute on function public.tournament_record_result(uuid, integer, integer, text) to authenticated;
revoke all on function public.tournament_manage_ok(uuid, text), public.tournament_assert_editable(uuid), public.tournament_seed_order(integer) from authenticated;

commit;
