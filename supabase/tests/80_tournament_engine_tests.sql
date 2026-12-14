-- Phase 16.2.7 part 2 database tests. Run after 10 to 70.
\set ON_ERROR_STOP off
-- Plays every match of a tournament, the higher seed (team a) winning 2-1, until nothing is left to play.
create or replace function test.play_out(p_tournament uuid) returns integer language plpgsql as $$
declare r record; n integer := 0;
begin
  loop
    select * into r from public.tournament_matches
     where tournament_id = p_tournament and status = 'scheduled' and team_a is not null and team_b is not null
     order by bracket_side, round_number, match_number limit 1;
    exit when not found;
    perform public.tournament_record_result(r.id, 2, 1, null);
    n := n + 1;
    exit when n > 200;
  end loop;
  return n;
end $$;

do $$ declare v_t1 uuid; v_t2 uuid; v_t3 uuid; v_t4 uuid; v_t5 uuid; v_m uuid; v_w uuid; v_count integer; v_ids uuid[]; begin
  -- Setup: one SK tournament with four seeded teams and players (created by the SK Admin)
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_t1 := public.cms_save('tournaments', null, '{"title":"SK Cup Single","sport":"Basketball","format":"single_elimination","status":"registration_open"}');
  perform set_config('test.t1', v_t1::text, false);
  perform test.works('S1 team Alpha (seed 1)', format($q$select public.tournament_team_save(%L, null, 'Alpha', 1)$q$, v_t1));
  perform test.works('S2 team Bravo (seed 2)', format($q$select public.tournament_team_save(%L, null, 'Bravo', 2)$q$, v_t1));
  perform test.works('S3 team Charlie (seed 3)', format($q$select public.tournament_team_save(%L, null, 'Charlie', 3)$q$, v_t1));
  perform test.works('S4 team Delta (seed 4)', format($q$select public.tournament_team_save(%L, null, 'Delta', 4)$q$, v_t1));
  perform test.raises('S5 a duplicate seed is refused', format($q$select public.tournament_team_save(%L, null, 'Echo', 1)$q$, v_t1), 'unique');
  perform test.raises('S6 a seed of zero is refused', format($q$select public.tournament_team_save(%L, null, 'Echo', 0)$q$, v_t1), 'Seed must be 1 or more');
  perform test.works('S7 a player with a private contact is added',
    format($q$select public.tournament_player_save(%L, (select id from public.tournament_teams where tournament_id=%L and name='Alpha'), null, 'Player One', '0917 000 0000')$q$, v_t1, v_t1));
  perform test.works('S8 a second player is added', format($q$select public.tournament_player_save(%L, (select id from public.tournament_teams where tournament_id=%L and name='Alpha'), null, 'Player Two', null)$q$, v_t1, v_t1));
  perform test.raises('S9 a player name is required', format($q$select public.tournament_player_save(%L, (select id from public.tournament_teams where tournament_id=%L and name='Alpha'), null, '  ', null)$q$, v_t1, v_t1), 'Player name');

  -- Bracket: standard seeding puts 1 v 4 and 2 v 3 in the first round
  perform test.works('B1 the bracket is created', format($q$select public.tournament_generate_bracket(%L)$q$, v_t1));
  perform test.check('B2 three matches (two semifinals and a final)', test.owner_val(format('select count(*)::text from public.tournament_matches where tournament_id=%L', v_t1)) = '3');
  perform test.check('B3 seed 1 meets seed 4 in the first round',
    test.owner_val(format($q$select count(*)::text from public.tournament_matches m join public.tournament_teams a on a.id=m.team_a join public.tournament_teams b on b.id=m.team_b where m.tournament_id=%L and ((a.name='Alpha' and b.name='Delta') or (a.name='Delta' and b.name='Alpha'))$q$, v_t1)) = '1');
  perform test.raises('B4 the bracket cannot be created twice', format($q$select public.tournament_generate_bracket(%L)$q$, v_t1), 'locked');
  perform test.raises('B5 teams are locked once the bracket exists', format($q$select public.tournament_team_save(%L, null, 'Late', 9)$q$, v_t1), 'locked');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('B6 a Barangay Official cannot build a bracket (outside the SK scope)', format($q$select public.tournament_generate_bracket(%L)$q$, v_t1), 'Not authorized');
  reset role;

  -- Results and advancement
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  select id into v_m from public.tournament_matches where tournament_id = v_t1 and round_number = 1 and match_number = 1;
  perform test.raises('R1 a tie is refused', format($q$select public.tournament_record_result(%L, 5, 5, null)$q$, v_m), 'tie');
  perform test.raises('R2 a negative score is refused', format($q$select public.tournament_record_result(%L, -1, 5, null)$q$, v_m), 'whole numbers');
  perform test.works('R3 the first semifinal is recorded', format($q$select public.tournament_record_result(%L, 10, 8, null)$q$, v_m));
  reset role;
  perform test.check('R4 the winner moved to the final',
    test.owner_val(format($q$select count(*)::text from public.tournament_matches f where f.tournament_id=%L and f.round_number=2 and f.team_a is not null$q$, v_t1)) = '1');
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  select id into v_w from public.tournament_matches where tournament_id = v_t1 and round_number = 1 and match_number = 2;
  perform test.works('R5 the second semifinal is recorded (team b wins)', format($q$select public.tournament_record_result(%L, 7, 9, null)$q$, v_w));
  reset role;
  perform test.check('R6 the final has both finalists', test.owner_val(format($q$select (team_a is not null and team_b is not null)::text from public.tournament_matches where tournament_id=%L and round_number=2$q$, v_t1)) = 'true');
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  select id into v_m from public.tournament_matches where tournament_id = v_t1 and round_number = 2;
  perform test.works('R7 the final is recorded', format($q$select public.tournament_record_result(%L, 12, 10, null)$q$, v_m));
  perform test.raises('R8 a correction needs a reason', format($q$select public.tournament_record_result(%L, 10, 12, null)$q$, (select id from public.tournament_matches where tournament_id=v_t1 and round_number=1 and match_number=1)), 'reason');
  perform test.raises('R9 changing a winner after the next match has a result is refused',
    format($q$select public.tournament_record_result(%L, 6, 12, 'Scorer error on the sheet')$q$, (select id from public.tournament_matches where tournament_id=v_t1 and round_number=1 and match_number=1)), 'next match already has a result');
  perform test.works('R10 a correction that keeps the same winner is allowed',
    format($q$select public.tournament_record_result(%L, 11, 8, 'Scorer corrected the points')$q$, (select id from public.tournament_matches where tournament_id=v_t1 and round_number=1 and match_number=1)));
  reset role;
  perform test.check('R11 the correction history keeps old and new scores',
    test.owner_val(format($q$select count(*)::text from public.tournament_results r join public.tournament_matches m on m.id=r.match_id where m.tournament_id=%L and r.old_score_a=10 and r.new_score_a=11$q$, v_t1)) = '1');
  perform test.check('R12 the match result shows the corrected score',
    test.owner_val(format($q$select score_a::text from public.tournament_matches where tournament_id=%L and round_number=1 and match_number=1$q$, v_t1)) = '11');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('R13 a Barangay Official cannot see correction history', (select count(*) from public.tournament_results) = 0);
  reset role;

  -- Privacy: players are visible to staff in scope, never to visitors
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.check('P1 an approver sees the players and their contact details', (select count(*) from public.tournament_players where tournament_id = v_t1) = 2);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('P2 a Barangay Official cannot see the players', (select count(*) from public.tournament_players) = 0);
  reset role;

  -- Publish, then visitors see teams, matches and standings but never players
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.works('P3 submit the tournament', format($q$select public.cms_transition('tournaments', %L, 'submit')$q$, v_t1));
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('P4 approve', format($q$select public.cms_transition('tournaments', %L, 'approve')$q$, v_t1));
  perform test.works('P5 publish', format($q$select public.cms_transition('tournaments', %L, 'publish')$q$, v_t1));
  reset role;
  perform test.as_anon();
  perform test.check('P6 visitors see the matches of the published tournament', (select count(*) from public.tournament_matches where tournament_id = v_t1) = 3);
  perform test.check('P7 visitors see the standings', (select count(*) from public.tournament_standings where tournament_id = v_t1) = 4);
  perform test.raises('P8 visitors cannot read the players table at all', $q$select count(*) from public.tournament_players$q$, 'permission denied');
  reset role;

  -- Round robin: every pair plays once
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_t2 := public.cms_save('tournaments', null, '{"title":"SK Round Robin","sport":"Chess","format":"round_robin","status":"registration_open"}');
  perform public.tournament_team_save(v_t2, null, 'Red', null);
  perform public.tournament_team_save(v_t2, null, 'Blue', null);
  perform public.tournament_team_save(v_t2, null, 'Green', null);
  perform test.works('RR1 a round robin of 3 teams is created', format($q$select public.tournament_generate_bracket(%L)$q$, v_t2));
  perform test.check('RR2 three games (every pair once, one team rests each round)', test.owner_val(format('select count(*)::text from public.tournament_matches where tournament_id=%L', v_t2)) = '3');
  perform test.check('RR3 every pair meets exactly once',
    test.owner_val(format($q$select count(distinct least(team_a,team_b)||'-'||greatest(team_a,team_b))::text from public.tournament_matches where tournament_id=%L$q$, v_t2)) = '3');
  perform test.play_out(v_t2);
  perform test.check('RR4 all round robin games are completed', test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L and status='completed'$q$, v_t2)) = '3');
  reset role;
  perform test.check('RR5 each completed game has a winner', test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L and winner_id is not null$q$, v_t2)) = '3');
  reset role;

  -- Double elimination (4 teams): losers drop down, grand final decides
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_t3 := public.cms_save('tournaments', null, '{"title":"SK Double 4","sport":"Volleyball","format":"double_elimination","status":"registration_open"}');
  for i in 1..4 loop perform public.tournament_team_save(v_t3, null, 'Team '||i, i); end loop;
  perform test.works('DE1 a double elimination of 4 teams is created', format($q$select public.tournament_generate_bracket(%L)$q$, v_t3));
  perform test.check('DE2 six matches: winners (3), losers (2), grand final (1)',
    test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L$q$, v_t3)) = '6');
  perform test.play_out(v_t3);
  perform test.check('DE3 every match of the double elimination is played to the end',
    test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L and status='scheduled'$q$, v_t3)) = '0');
  perform test.check('DE4 the grand final has a champion',
    test.owner_val(format($q$select winner_id is not null::text from public.tournament_matches where tournament_id=%L and bracket_side='final'$q$, v_t3)) = 'true');
  perform test.check('DE5 a team that lost once can still win (the losers bracket worked)',
    test.owner_val(format($q$select (select count(*) from public.tournament_matches m where m.tournament_id=%L and m.bracket_side='losers' and m.status='completed')::text$q$, v_t3)) = '2');
  reset role;

  -- Double elimination (8 teams): full structure and a complete run-through
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_t4 := public.cms_save('tournaments', null, '{"title":"SK Double 8","sport":"Futsal","format":"double_elimination","status":"registration_open"}');
  for i in 1..8 loop perform public.tournament_team_save(v_t4, null, 'Side '||i, i); end loop;
  perform test.works('DE6 a double elimination of 8 teams is created', format($q$select public.tournament_generate_bracket(%L)$q$, v_t4));
  perform test.check('DE7 14 matches: winners 7, losers 6, grand final 1',
    test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L$q$, v_t4)) = '14');
  perform test.check('DE8 the losers bracket has the expected round sizes (2, 2, 1, 1)',
    test.owner_val(format($q$select string_agg(c::text, ',' order by r) from (select round_number r, count(*) c from public.tournament_matches where tournament_id=%L and bracket_side='losers' group by round_number) x$q$, v_t4)) = '2,2,1,1');
  perform test.check('DE9 every match that is not the grand final has a route for its winner (or is the grand final)',
    test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L and next_winner_match_id is null and bracket_side<>'final'$q$, v_t4)) = '0');
  perform test.play_out(v_t4);
  perform test.check('DE10 all 14 matches of the 8-team double elimination are played',
    test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L and status='completed'$q$, v_t4)) = '14');
  reset role;

  -- Single elimination with 8 teams: 7 matches, played out
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_t5 := public.cms_save('tournaments', null, '{"title":"SK Single 8","sport":"Badminton","format":"single_elimination","status":"registration_open"}');
  for i in 1..8 loop perform public.tournament_team_save(v_t5, null, 'Pair '||i, i); end loop;
  perform test.works('SE1 a single elimination of 8 teams is created', format($q$select public.tournament_generate_bracket(%L)$q$, v_t5));
  perform test.check('SE2 seven matches', test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L$q$, v_t5)) = '7');
  perform test.play_out(v_t5);
  perform test.check('SE4 single elimination is fully played', test.owner_val(format($q$select count(*)::text from public.tournament_matches where tournament_id=%L and status='completed'$q$, v_t5)) = '7');
  perform test.raises('SE5 a bracket of 6 teams is refused', format($q$select public.tournament_generate_bracket(%L)$q$, (select public.cms_save('tournaments', null, '{"title":"SK Six","sport":"Chess","format":"single_elimination"}'))), 'need 2, 4, 8, 16 or 32');
  reset role;
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where n > (select coalesce(max(n),0) from test.results where name like 'E5%') order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
