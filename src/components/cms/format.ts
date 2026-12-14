const dateFmt = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium' });
const dateTimeFmt = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });

export function fmtDate(value: string | null | undefined): string {
  if (!value) return '-';
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? '-' : dateFmt.format(new Date(ms));
}
export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? '-' : dateTimeFmt.format(new Date(ms));
}
