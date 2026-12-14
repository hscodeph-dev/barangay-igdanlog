import { generateTournamentBracket, recordTournamentResult, saveTournamentPlayer, saveTournamentTeam } from '@/app/admin/cms-actions';
import { SubmitButton } from '@/components/cms/submit-button';
import type { TournamentEngine } from '@/lib/cms/data';

const sideLabel: Record<string, string> = { main: 'Round', winners: 'Winners', losers: 'Losers', final: 'Final' };

/**
 * Teams, players, bracket and results of one tournament. Visible to SK staff only.
 * canManage: may add teams and players. canResults: may record results and build the bracket.
 */
export function TournamentEnginePanel({
  tournamentId, returnTo, engine, canManage, canResults, locked, format,
}: {
  tournamentId: string; returnTo: string; engine: TournamentEngine; canManage: boolean; canResults: boolean; locked: boolean; format: string;
}) {
  const teamName = new Map(engine.teams.map((t) => [t.id, t.name]));
  const hasBracket = engine.matches.length > 0;
  const playersOf = (teamId: string) => engine.players.filter((p) => p.team_id === teamId);

  return (
    <section className="d15-panel cm-view" aria-labelledby="engine-title">
      <h2 id="engine-title">Teams, players and results</h2>
      <p className="cm-row-note">Players and their contact details are visible to SK staff only. Visitors see team names and results.</p>

      <h3>Teams</h3>
      {engine.teams.length === 0 ? <p>No teams yet.</p> : (
        <ul className="cm-team-list">
          {engine.teams.map((t) => (
            <li key={t.id}>
              <strong>{t.seed !== null ? `#${t.seed} ` : ''}{t.name}</strong>
              {playersOf(t.id).length > 0 ? (
                <ul>
                  {playersOf(t.id).map((p) => (
                    <li key={p.id}>{p.display_name}{p.private_contact ? <small className="cm-row-note"> · contact: {p.private_contact}</small> : null}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {canManage && !locked ? (
        <div className="cm-split">
          <form action={saveTournamentTeam} className="cm-form">
            <input type="hidden" name="module" value="tournaments" />
            <input type="hidden" name="id" value={tournamentId} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <div className="cm-grid">
              <div className="cm-field">
                <label htmlFor="team-name">Team name</label>
                <input id="team-name" name="name" type="text" required maxLength={100} />
              </div>
              <div className="cm-field">
                <label htmlFor="team-seed">Seed (optional, 1 is strongest)</label>
                <input id="team-seed" name="seed" type="number" min={1} max={999} step={1} />
              </div>
            </div>
            <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">Add team</SubmitButton>
          </form>
          {engine.teams.length > 0 ? (
            <form action={saveTournamentPlayer} className="cm-form">
              <input type="hidden" name="module" value="tournaments" />
              <input type="hidden" name="id" value={tournamentId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <div className="cm-grid">
                <div className="cm-field">
                  <label htmlFor="player-team">Team</label>
                  <select id="player-team" name="teamId" required defaultValue="">
                    <option value="" disabled>Choose a team</option>
                    {engine.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <div className="cm-field">
                  <label htmlFor="player-name">Player name</label>
                  <input id="player-name" name="displayName" type="text" required maxLength={100} />
                </div>
                <div className="cm-field cm-wide">
                  <label htmlFor="player-contact">Private contact (optional, staff only)</label>
                  <input id="player-contact" name="privateContact" type="text" maxLength={120} />
                </div>
              </div>
              <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">Add player</SubmitButton>
            </form>
          ) : null}
        </div>
      ) : null}
      {locked ? <p className="cm-row-note">Teams and players are locked because the bracket has been created.</p> : null}

      <h3>Bracket and matches</h3>
      {!hasBracket ? (
        canResults && engine.teams.length >= 2 ? (
          <form action={generateTournamentBracket}>
            <input type="hidden" name="module" value="tournaments" />
            <input type="hidden" name="id" value={tournamentId} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <p className="cm-row-note">
              {format === 'round_robin'
                ? 'Creates a round robin: every pair of teams plays once.'
                : format === 'double_elimination'
                  ? 'Creates a double elimination bracket. Needs 4, 8, 16 or 32 teams. Seeds decide the first-round pairings.'
                  : 'Creates a single elimination bracket. Needs 2, 4, 8, 16 or 32 teams. Seeds decide the first-round pairings.'}
            </p>
            <SubmitButton className="cm-btn cm-btn-primary" pendingText="Creating...">Create bracket</SubmitButton>
          </form>
        ) : <p>The bracket is created once the teams are added.</p>
      ) : (
        <div className="cm-table-wrap">
          <table className="cm-table">
            <caption className="cm-sr">Matches</caption>
            <thead><tr><th scope="col">Match</th><th scope="col">Teams</th><th scope="col">Score</th><th scope="col">Status</th>{canResults ? <th scope="col">Record or correct</th> : null}</tr></thead>
            <tbody>
              {engine.matches.map((m) => {
                const a = m.team_a ? teamName.get(m.team_a) ?? 'Unknown' : 'Waiting';
                const b = m.team_b ? teamName.get(m.team_b) ?? 'Unknown' : 'Waiting';
                const ready = Boolean(m.team_a && m.team_b);
                return (
                  <tr key={m.id}>
                    <td data-label="Match">{sideLabel[m.bracket_side] ?? m.bracket_side} {m.round_number}.{m.match_number}</td>
                    <td data-label="Teams">{a} v {b}</td>
                    <td data-label="Score">{m.status === 'completed' ? `${m.score_a} : ${m.score_b}` : '-'}</td>
                    <td data-label="Status">{m.status === 'completed' ? 'Completed' : ready ? 'Ready' : 'Waiting for teams'}</td>
                    {canResults ? (
                      <td data-label="Record or correct">
                        {ready && m.status !== 'cancelled' ? (
                          <form action={recordTournamentResult} className="cm-inline-result">
                            <input type="hidden" name="module" value="tournaments" />
                            <input type="hidden" name="id" value={tournamentId} />
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <input type="hidden" name="matchId" value={m.id} />
                            <label className="cm-sr" htmlFor={`sa-${m.id}`}>Score for {a}</label>
                            <input id={`sa-${m.id}`} name="scoreA" type="number" min={0} max={999} step={1} required defaultValue={m.score_a ?? ''} className="cm-score" />
                            <span aria-hidden="true">:</span>
                            <label className="cm-sr" htmlFor={`sb-${m.id}`}>Score for {b}</label>
                            <input id={`sb-${m.id}`} name="scoreB" type="number" min={0} max={999} step={1} required defaultValue={m.score_b ?? ''} className="cm-score" />
                            {m.status === 'completed' ? (
                              <>
                                <label htmlFor={`rs-${m.id}`} className="cm-sr">Reason for the correction</label>
                                <input id={`rs-${m.id}`} name="reason" type="text" required minLength={3} maxLength={300} placeholder="Why is this corrected?" />
                              </>
                            ) : null}
                            <SubmitButton className="cm-btn cm-btn-neutral cm-btn-sm" pendingText="Saving...">{m.status === 'completed' ? 'Correct' : 'Save'}</SubmitButton>
                          </form>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {canResults ? <p className="cm-row-note">A correction is recorded in the history. A winner cannot be changed once the match it feeds into has a result.</p> : null}
    </section>
  );
}
