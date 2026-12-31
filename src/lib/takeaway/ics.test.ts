import { describe, expect, it } from 'vitest';
import { escapeText, firstCheckInDate, foldLine, reminderIcs } from './ics';

const opts = { year: 2027, siteUrl: 'https://fi.garrettholmes.com', now: new Date('2026-12-31T15:04:05Z'), uid: 'abc' };

describe('calendar reminder', () => {
  it('picks the first Saturday from 2 January', () => {
    expect(firstCheckInDate(2027)).toEqual({ y: 2027, m: 1, d: 2 }); // 2 Jan 2027 is a Saturday
    expect(firstCheckInDate(2028)).toEqual({ y: 2028, m: 1, d: 8 }); // 1 Jan 2028 is a Saturday, so the next one
    expect(firstCheckInDate(2026)).toEqual({ y: 2026, m: 1, d: 3 });
  });

  it('writes a valid VCALENDAR with CRLF line endings', () => {
    const text = reminderIcs(opts);
    expect(text.endsWith('\r\n')).toBe(true);
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    const lines = text.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('UID:abc@fi.garrettholmes.com');
    expect(lines).toContain('DTSTAMP:20261231T150405Z');
    expect(lines).toContain('DTSTART;VALUE=DATE:20270102');
    expect(lines).toContain('DTEND;VALUE=DATE:20270103');
    expect(lines.some((l) => l.startsWith('RRULE:FREQ=YEARLY'))).toBe(true);
    expect(text.match(/BEGIN:/g)?.length).toBe(text.match(/END:/g)?.length);
    expect(lines.filter((l) => l !== '').at(-1)).toBe('END:VCALENDAR');
  });

  it('folds every line to 75 octets and unfolds back to the original', () => {
    const text = reminderIcs(opts);
    const enc = new TextEncoder();
    for (const l of text.split('\r\n')) expect(enc.encode(l).length).toBeLessThanOrEqual(75);
    const unfolded = text.replace(/\r\n /g, '');
    expect(unfolded).toContain('https://fi.garrettholmes.com');
    expect(unfolded).toMatch(/DESCRIPTION:Time for the yearly check-in\. Open the calculator\\, choose/);
  });

  it('carries no plan data', () => {
    const text = reminderIcs(opts);
    expect(text).not.toMatch(/\$\d/);
  });

  it('escapes text and does not split multi-byte characters', () => {
    expect(escapeText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const long = 'DESCRIPTION:' + '’'.repeat(60);
    const folded = foldLine(long);
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
  });
});
