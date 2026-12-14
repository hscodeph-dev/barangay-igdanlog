import { describe, expect, it } from 'vitest';
import { classifyError, errorTexts } from '@/lib/cms/messages';

describe('tournament error messages', () => {
  it.each([
    ['A match cannot end in a tie', 'tie'],
    ['Scores must be whole numbers from 0 to 999', 'scores'],
    ['The next match already has a result. Correct that match first.', 'nextdone'],
    ['Both teams must be known before a result can be recorded', 'known'],
    ['Teams and players can only be changed before the tournament starts', 'teamslocked'],
    ['Teams and players are locked once the bracket has been created', 'teamslocked'],
    ['Single and double elimination need 2, 4, 8, 16 or 32 teams', 'bracket'],
    ['A round robin needs at least 2 teams', 'bracket'],
    ['Team name must be 1 to 100 characters', 'invalid'],
    ['A cancelled match cannot have a result', 'invalid'],
  ])('maps "%s" to %s', (msg, code) => {
    expect(classifyError(msg)).toBe(code);
  });
  it('every tournament message has a friendly text (no raw database wording)', () => {
    for (const code of ['tie', 'scores', 'nextdone', 'known', 'teamslocked', 'bracket']) {
      expect(errorTexts[code]).toBeTruthy();
      expect(errorTexts[code]).not.toMatch(/violates|function public|constraint/);
    }
  });
});
