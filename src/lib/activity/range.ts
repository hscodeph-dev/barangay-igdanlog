// Date range for the activity log, in Philippine Time (UTC+8, no daylight saving).
// The end date is included in full: the range ends at the start of the NEXT day.
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function validDay(s: string): boolean {
  if (!DAY.test(s)) return false;
  const ms = Date.parse(`${s}T00:00:00+08:00`);
  return !Number.isNaN(ms) && new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10) === s;
}

export function parseDayRange(start: string | null, end: string | null): { from: string | null; to: string | null; error: string | null } {
  const s = start?.trim() || '';
  const e = end?.trim() || '';
  if (s && !validDay(s)) return { from: null, to: null, error: 'Enter a valid start date.' };
  if (e && !validDay(e)) return { from: null, to: null, error: 'Enter a valid end date.' };
  if (s && e && e < s) return { from: null, to: null, error: 'The end date must not be before the start date.' };
  const from = s ? new Date(Date.parse(`${s}T00:00:00+08:00`)).toISOString() : null;
  const to = e ? new Date(Date.parse(`${e}T00:00:00+08:00`) + 24 * 3600 * 1000).toISOString() : null;
  return { from, to, error: null };
}

// Today's date in Philippine Time, as YYYY-MM-DD (for file names).
export function phtToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
