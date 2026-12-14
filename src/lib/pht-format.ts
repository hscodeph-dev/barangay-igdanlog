// Date and time in Philippine Time, in the format of the reference header:
// "Monday, December 14, 2026 at 02:54:33 AM (PHT)"
const DATE = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });

export function formatPhtDateTime(at: Date): string {
  return `${DATE.format(at)} at ${TIME.format(at)} (PHT)`;
}
