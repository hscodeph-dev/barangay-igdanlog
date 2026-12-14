import type { FieldDef } from '@/lib/cms/registry';

// Turns submitted form data into a clean payload for the database, or field errors.
// Nothing here is trusted by the database: it validates again.

export type FormSource = { get(name: string): FormDataEntryValue | null };
export type ParseResult =
  | { ok: true; data: Record<string, unknown>; values: Record<string, string> }
  | { ok: false; errors: Record<string, string>; values: Record<string, string> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000; // Philippine Standard Time is UTC+8 with no daylight saving

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/** "2026-12-20T09:30" (typed in Philippine time) -> "2026-12-20T09:30:00+08:00", or null if invalid */
export function manilaLocalToIso(value: string): string | null {
  const m = LOCAL_DATETIME.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number) as unknown as number[];
  const probe = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const real =
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === mo - 1 &&
    probe.getUTCDate() === d &&
    probe.getUTCHours() === h &&
    probe.getUTCMinutes() === mi;
  return real ? `${value}:00+08:00` : null;
}

/** A stored timestamp -> the value a datetime-local input expects, in Philippine time */
export function isoToManilaLocal(value: unknown): string {
  if (typeof value !== 'string' || value === '') return '';
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return '';
  return new Date(ms + MANILA_OFFSET_MS).toISOString().slice(0, 16);
}

/** Stored value -> text for a form input */
export function toFormValue(field: FieldDef, value: unknown): string {
  if (value === null || value === undefined) return '';
  if (field.type === 'lines') return Array.isArray(value) ? value.map(String).join('\n') : '';
  switch (field.type) {
    case 'checkbox':
      return value === true ? 'on' : '';
    case 'datetime':
      return isoToManilaLocal(value);
    default:
      return String(value);
  }
}

function clean(text: string, multiline: boolean): string {
  const noNull = text.replace(/\u0000/g, '');
  return multiline ? noNull.replace(/\r\n?/g, '\n').trim() : noNull.replace(/[\r\n]+/g, ' ').trim();
}

export function parseForm(
  fields: FieldDef[],
  source: FormSource,
  crossCheck?: (data: Record<string, unknown>) => Record<string, string>,
): ParseResult {
  const data: Record<string, unknown> = {};
  const values: Record<string, string> = {};
  const errors: Record<string, string> = {};

  for (const f of fields) {
    const entry = source.get(f.name);
    const rawText = typeof entry === 'string' ? entry : '';

    if (f.type === 'checkbox') {
      const on = rawText === 'on' || rawText === 'true';
      values[f.name] = on ? 'on' : '';
      data[f.name] = on;
      continue;
    }

    const text = clean(rawText, f.type === 'textarea' || f.type === 'lines');
    values[f.name] = text;

    if (f.type === 'lines') {
      const items = text.split('\n').map((x) => x.trim()).filter(Boolean);
      if (f.required && items.length === 0) errors[f.name] = `${f.label} is required.`;
      else if (items.length > 30) errors[f.name] = `${f.label} can have at most 30 lines.`;
      else if (items.some((x) => x.length > 300)) errors[f.name] = `Each line of ${f.label.toLowerCase()} must be at most 300 characters.`;
      else data[f.name] = items;
      continue;
    }

    if (text === '') {
      if (f.required) {
        errors[f.name] = `${f.label} is required.`;
        continue;
      }
      if (f.type === 'number') data[f.name] = f.nullable ? null : f.min !== undefined && f.min > 0 ? f.min : 0;
      else if (f.type === 'category' || f.type === 'datetime' || f.nullable) data[f.name] = null;
      else data[f.name] = '';
      continue;
    }

    // file fields carry the stored path (set by the upload step), validated as text
    const kind = f.type === 'image' || f.type === 'document' ? 'text' : f.type;
    switch (kind) {
      case 'text':
      case 'textarea': {
        const max = f.max ?? (f.type === 'text' ? 200 : 20000);
        if (text.length > max) errors[f.name] = `${f.label} must be at most ${max} characters.`;
        else data[f.name] = text;
        break;
      }
      case 'select': {
        if (!f.options?.some((o) => o.value === text)) errors[f.name] = `Choose a valid ${f.label.toLowerCase()}.`;
        else data[f.name] = text;
        break;
      }
      case 'category': {
        if (!isUuid(text)) errors[f.name] = `Choose a valid ${f.label.toLowerCase()}.`;
        else data[f.name] = text;
        break;
      }
      case 'datetime': {
        const iso = manilaLocalToIso(text);
        if (!iso) errors[f.name] = `${f.label} is not a valid date and time.`;
        else data[f.name] = iso;
        break;
      }
      case 'number': {
        if (!/^-?\d{1,9}$/.test(text)) {
          errors[f.name] = `${f.label} must be a whole number.`;
          break;
        }
        const n = Number(text);
        if (f.min !== undefined && n < f.min) errors[f.name] = `${f.label} must be at least ${f.min}.`;
        else if (f.max !== undefined && n > f.max) errors[f.name] = `${f.label} must be at most ${f.max}.`;
        else data[f.name] = n;
        break;
      }
    }
  }

  if (Object.keys(errors).length === 0 && crossCheck) {
    Object.assign(errors, crossCheck(data));
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors, values } : { ok: true, data, values };
}
