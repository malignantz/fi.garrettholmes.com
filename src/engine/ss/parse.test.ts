import { describe, expect, it } from 'vitest';
import pasteA from '../../../tests/fixtures/ss/paste-case-a-chrome.txt?raw';
import pasteB from '../../../tests/fixtures/ss/paste-case-b-edge.txt?raw';
import { parseEarnings } from './parse';

const CY = 2027;
const parse = (t: string) => parseEarnings(t, { currentYear: CY });
const pairs = (t: string) => parse(t).rows.map((r) => [r.year, r.earnings]);
const THREE = [
  [2016, 80000],
  [2017, 90000],
  [2018, 100000],
];

describe('parseEarnings: ssa.gov account table', () => {
  it('Chrome, one row per line, tab separated, with header and page text', () => {
    const t =
      'my Social Security\nEarnings Record\nWork Year\nTaxed Social Security Earnings\nTaxed Medicare Earnings\n' +
      '2018\t$100,000\t$100,000\n2017\t$90,000\t$90,000\n2016\t$80,000\t$80,000\n' +
      'Estimated Total Taxes Paid\nFor Social Security\nPaid by you:\n$10,000\nPaid by your employers:\n$10,000\n';
    expect(pairs(t)).toEqual(THREE);
    expect(parse(t).warnings).toEqual([]);
  });

  it('Firefox, cells separated by space and tab', () => {
    const t = 'Work Year\n\t\nTaxed Social Security Earnings\n\t\nTaxed Medicare Earnings\n2018 \t$100,000 \t$100,000\n2017 \t$90,000 \t$90,000\n2016 \t$80,000 \t$80,000\n';
    expect(pairs(t)).toEqual(THREE);
  });

  it('Edge, one cell per line with trailing spaces', () => {
    const t = 'Work Year \nTaxed Social Security Earnings \nTaxed Medicare Earnings \n2018 \n$100,000 \n$100,000 \n2017 \n$90,000 \n$90,000 \n2016 \n$80,000 \n$80,000';
    expect(pairs(t)).toEqual(THREE);
  });

  it('the whole table on one line, header glued to the first year', () => {
    const t = 'Work YearTaxed Social Security EarningsTaxed Medicare Earnings2018 $100,000 $100,000 2017 $90,000 $90,000 2016 $80,000 $80,000\nNot sure if you need a correction?';
    expect(pairs(t)).toEqual(THREE);
  });

  it('takes the Social Security column, not the larger Medicare column', () => {
    const t = '2024\t$168,600\t$250,000\n2023\t$160,200\t$201,000\n';
    expect(pairs(t)).toEqual([
      [2023, 160200],
      [2024, 168600],
    ]);
  });

  it('"Not yet recorded" for the latest year, any case', () => {
    const r = parse('2026\tNot yet recorded\tNot yet recorded\n2025\t$90,000\t$90,000\n2024\t$80,000\t$80,000');
    expect(r.rows).toEqual([
      { year: 2024, earnings: 80000 },
      { year: 2025, earnings: 90000 },
      { year: 2026, earnings: 0, notRecorded: true },
    ]);
    expect(r.warnings.some((w) => w.includes('2026') && w.includes('Not yet recorded'))).toBe(true);
    expect(pairs('2026 NOT YET RECORDED NOT YET RECORDED 2025 $90,000 $90,000 2024 $80,000 $80,000')).toEqual([
      [2024, 80000],
      [2025, 90000],
      [2026, 0],
    ]);
  });

  it('rows before Medicare began in 1966', () => {
    const t = '1966\t$2,966\t$2,966\n1965\t$2,965\tMedicare Began in 1966\n1964\t$2,964\n1963\t$2,963';
    expect(pairs(t)).toEqual([
      [1963, 2963],
      [1964, 2964],
      [1965, 2965],
      [1966, 2966],
    ]);
  });

  it('Windows line endings and non-breaking spaces', () => {
    const t = '2018 $100,000 $100,000\r\n2017 $90,000 $90,000\r\n2016 $80,000 $80,000\r\n';
    expect(pairs(t)).toEqual(THREE);
  });

  it('a stray year in text before a run-on table is skipped', () => {
    expect(pairs('As of 2026 2018 $1,000 $1,000 2017 $900 $900 2016 $800 $800')).toEqual([
      [2016, 800],
      [2017, 900],
      [2018, 1000],
    ]);
  });
});

describe('parseEarnings: printed or PDF Statement', () => {
  const rows = ['1971-1980 $ 2,142 $ 2,142', '1981-1990 87,102 87,102', '2001 34,147 34,147', '2002 34,846 34,846', '2003 Not yet recorded'];

  it('spreads multi-year rows evenly and warns', () => {
    const r = parse(['Work Year', 'Earnings Taxed for Social Security', 'Earnings Taxed for Medicare (began 1966)', ...rows].join('\n'));
    expect(r.rows.length).toBe(23);
    expect(r.rows[0]).toEqual({ year: 1971, earnings: 214.2, fromRange: '1971-1980' });
    expect(r.rows[10]).toEqual({ year: 1981, earnings: 8710.2, fromRange: '1981-1990' });
    expect(r.rows.at(-1)).toEqual({ year: 2003, earnings: 0, notRecorded: true });
    expect(r.warnings.some((w) => w.includes('split evenly'))).toBe(true);
  });

  it('accepts an en dash or spaced dash in the range, and one cell per line', () => {
    expect(pairs('1981–1990 $100,000 $100,000').length).toBe(10);
    expect(pairs('1981 - 1990 $100,000 $100,000').length).toBe(10);
    expect(pairs('1981-1990\n$\n100,000\n$\n100,000\n1991\n5,000\n5,000').at(-1)).toEqual([1991, 5000]);
  });

  it('pdftotext -layout output with text beside the table', () => {
    const t = [
      '              Earnings        Earnings Taxed      Your Social Security Benefits',
      '  Work Year Social Security    (began 1966)         only source of retirement income.',
      '  1981-1990           87,102           87,102       accounts to make sure you have enough money',
      '    1991             24,606            24,606       You need at least 10 years of work (40 credits) to',
      '    1992            Not yet recorded                ex-spouse’s record.',
    ].join('\n');
    const r = parse(t);
    expect(r.rows.length).toBe(12);
    expect(r.rows[10]).toEqual({ year: 1991, earnings: 24606 });
    expect(r.rows[11]).toEqual({ year: 1992, earnings: 0, notRecorded: true });
  });

  it('does not read a range followed by a phone number, address or count as a row', () => {
    expect(parse('2020-2025\n1-800-772-1213').rows).toEqual([]);
    expect(parse('Acme Corp\n2010-2015\n123 Main St').rows).toEqual([]);
    expect(parse('1991-2025\n35 years of earnings').rows).toEqual([]);
    expect(parse('1980-1971 $ 2,142 $ 2,142').rows).toEqual([]);
  });
});

describe('parseEarnings: spreadsheet columns and plain lines', () => {
  it('two tab-separated columns with a header', () => {
    expect(pairs('Year\tEarnings\n2016\t80000\n2017\t90000\n2018\t100000')).toEqual(THREE);
  });
  it('two tab-separated columns without a header', () => {
    expect(pairs('2016\t80000\n2017\t90000\n2018\t100000\n')).toEqual(THREE);
  });
  it('comma-separated, plain and quoted thousands', () => {
    expect(pairs('Year,Earnings\n2016,80000\n2017,90000\n2018,100000')).toEqual(THREE);
    expect(pairs('2016,"$80,000"\n2017,"90,000"\n2018,"$100,000.00"')).toEqual(THREE);
    expect(pairs('2016, 80,000\n2017, 90,000\n2018, 100,000')).toEqual(THREE);
  });
  it('plain "year amount" lines, any order', () => {
    expect(pairs('2018 100000\n2016 80000\n2017 90000')).toEqual(THREE);
    expect(pairs('2018: $100,000\n2017: $90,000\n2016: $80,000')).toEqual(THREE);
  });
  it('amounts that look like years stay amounts', () => {
    expect(pairs('1984 1500 1500\n1985 2000 2000\n1987 1995 1995')).toEqual([
      [1984, 1500],
      [1985, 2000],
      [1987, 1995],
    ]);
    expect(pairs('1987 1995 2100 1986 2500 2500 1985 2000 2000')).toEqual([
      [1985, 2000],
      [1986, 2500],
      [1987, 1995],
    ]);
    expect(pairs('Year Earnings 1984 1500 1985 2000 1986 2500')).toEqual([
      [1984, 1500],
      [1985, 2000],
      [1986, 2500],
    ]);
  });
  it('a Year / Age / Earnings layout skips the age column', () => {
    expect(pairs('Year\tAge\tEarnings\n2016\t30\t$80,000\n2017\t31\t$90,000\n2018\t32\t$100,000')).toEqual(THREE);
  });
  it('cents are kept', () => {
    expect(pairs('2020 $12,345.67')).toEqual([[2020, 12345.67]]);
  });
});

describe('parseEarnings: problems are warnings, never exceptions', () => {
  it('impossible years are rejected', () => {
    const r = parse('1950 $3,000\n1951 $3,100\n2029 $5,000\n2028 $4,000');
    expect(r.rows.map((x) => x.year)).toEqual([1951, 2028]);
    expect(r.warnings.some((w) => w.includes('before 1951'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('2029'))).toBe(true);
  });
  it('duplicate years keep the last amount, with a warning', () => {
    const r = parse('2017 $90,000\n2017 $5,000\n2018 $1,000');
    expect(r.rows).toEqual([
      { year: 2017, earnings: 5000 },
      { year: 2018, earnings: 1000 },
    ]);
    expect(r.warnings.some((w) => w.includes('2017') && w.includes('kept the last'))).toBe(true);
  });
  it('a table pasted twice is counted once', () => {
    const t = '2018\t$100,000\t$100,000\n2017\t$90,000\t$90,000\n2016\t$80,000\t$80,000\n';
    const r = parse(t + t);
    expect(r.rows.map((x) => [x.year, x.earnings])).toEqual(THREE);
    expect(r.warnings.some((w) => w.includes('appeared twice'))).toBe(true);
  });
  it('negative amounts are ignored with a warning', () => {
    const r = parse('2018 -$500\n2017 ($200)\n2016 $80,000');
    expect(r.rows).toEqual([{ year: 2016, earnings: 80000 }]);
    expect(r.warnings.filter((w) => w.includes('negative')).length).toBe(2);
  });
  it('an unreadable amount is reported and the rest is read', () => {
    const r = parse('1981 5,O00 5,O00\n1982 6,000 6,000\n1983 7,000 7,000');
    expect(r.rows.map((x) => x.year)).toEqual([1982, 1983]);
    expect(r.warnings.some((w) => w.includes('1981') && w.includes('5,O00'))).toBe(true);
  });
  it.each([
    ['empty', ''],
    ['spaces', '   \n\t '],
    ['prose', 'Hello, I earned a lot of money in my life.'],
    ['numbers only', '$5,000 $6,000 $7,000'],
    ['emoji and symbols', '\u{1F600} \u0000 %%% $$$ ,,, --- 12-34-5678'],
    ['binary-ish', String.fromCharCode(...Array.from({ length: 200 }, (_, i) => (i * 37) % 256))],
  ])('garbage (%s) returns no rows and a warning', (_, t) => {
    const r = parseEarnings(t, { currentYear: CY });
    expect(r.rows).toEqual([]);
    expect(r.warnings.length).toBeGreaterThan(0);
  });
  it('does not throw on a non-string', () => {
    expect(parseEarnings(undefined as unknown as string).rows).toEqual([]);
  });
});

describe('parseEarnings: fixture pastes', () => {
  it('Chrome full page for SSA example case A', () => {
    const r = parse(pasteA);
    expect(r.rows.length).toBe(41);
    expect(r.rows[0]).toEqual({ year: 1987, earnings: 17229 });
    expect(r.rows.at(-1)).toEqual({ year: 2027, earnings: 0, notRecorded: true });
  });
  it('Edge one-cell-per-line for SSA example case B', () => {
    const r = parse(pasteB);
    expect(r.rows.length).toBe(40);
    expect(r.rows.at(-1)).toEqual({ year: 2026, earnings: 184500 });
    expect(r.warnings).toEqual([]);
  });
});

describe('parseEarnings: fuzz', () => {
  it('never throws on 2,000 random inputs built from table fragments', () => {
    const parts = ['2018', '1999-2005', '$', '$1,234', '12,345.67', 'Not yet recorded', '\t', '\n', ' ', ',', '"', '-', '(', ')', 'Work Year', 'x', '0', '9999', '1951', ' ', '–'];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2000; i++) {
      let t = '';
      const n = Math.floor(rnd() * 40);
      for (let k = 0; k < n; k++) t += parts[Math.floor(rnd() * parts.length)];
      const r = parseEarnings(t, { currentYear: CY });
      for (const row of r.rows) {
        expect(row.year).toBeGreaterThanOrEqual(1951);
        expect(row.year).toBeLessThanOrEqual(CY + 1);
        expect(row.earnings).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(row.earnings)).toBe(true);
      }
    }
  });
});
