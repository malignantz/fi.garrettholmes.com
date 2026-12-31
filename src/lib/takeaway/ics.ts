// A yearly calendar reminder for the January check-in, as an RFC 5545 (iCalendar) file.
// It carries no plan data: only a title, a short description and the site's address.

export interface ReminderOptions {
  /** Calendar year of the first reminder (next January). */
  year: number;
  /** The site's address, written into the description and URL. */
  siteUrl: string;
  /** Clock, for DTSTAMP (UTC). */
  now: Date;
  /** Unique id; default a random one. */
  uid?: string;
}

/** First Saturday of January on or after the 2nd (so never New Year's Day itself). */
export function firstCheckInDate(year: number): { y: number; m: number; d: number } {
  for (let d = 2; d <= 8; d++) {
    if (new Date(Date.UTC(year, 0, d)).getUTCDay() === 6) return { y: year, m: 1, d };
  }
  return { y: year, m: 1, d: 2 };
}

/** Escapes a TEXT value (RFC 5545 section 3.3.11). */
export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * Folds one content line at 75 octets (section 3.1): continuation lines start with a space.
 * Never splits a UTF-8 character.
 */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let cur = '';
  let curBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (curBytes + b > limit) {
      parts.push(cur);
      cur = '';
      curBytes = 0;
      limit = 74; // the leading space counts towards 75
    }
    cur += ch;
    curBytes += b;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

function utcStamp(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function randomUid(): string {
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  } catch {
    // fall through
  }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

/** The .ics text: one all-day event on the first Saturday of January, repeating every year. */
export function reminderIcs(opts: ReminderOptions): string {
  const { y, m, d } = firstCheckInDate(opts.year);
  const start = `${y}${pad(m)}${pad(d)}`;
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const end = `${next.getUTCFullYear()}${pad(next.getUTCMonth() + 1)}${pad(next.getUTCDate())}`;
  const host = opts.siteUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '') || 'base-and-bonus';
  const uid = `${opts.uid ?? randomUid()}@${host}`;
  const description =
    'Time for the yearly check-in. Open the calculator, choose January check-in, and enter this year’s balance, ' +
    'last year’s base, last year’s return and last year’s inflation. The final December inflation figure is ' +
    `usually published in mid-January. ${opts.siteUrl}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Base & Bonus//January reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(opts.now)}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    'RRULE:FREQ=YEARLY;BYMONTH=1;BYDAY=SA;BYMONTHDAY=2,3,4,5,6,7,8',
    `SUMMARY:${escapeText('Retirement spending: January check-in')}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${opts.siteUrl}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText('January check-in for your retirement spending')}`,
    'TRIGGER;RELATED=START:PT9H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
