import { describe, expect, it } from 'vitest';
import { toCsv } from '../csv';

describe('toCsv', () => {
  it('writes a header and rows, with null as empty', () => {
    expect(
      toCsv([
        { a: 1, b: 'x' },
        { a: 2, b: null },
      ]),
    ).toBe('a,b\r\n1,x\r\n2,');
  });
  it('quotes commas, quotes and newlines, doubling inner quotes', () => {
    expect(toCsv([{ n: 'say "hi", ok\nbye' }])).toBe('n\r\n"say ""hi"", ok\nbye"');
  });
  it('uses the union of keys and JSON for objects', () => {
    expect(toCsv([{ a: 1 }, { b: ['x', 'y'] }])).toBe('a,b\r\n1,\r\n,"[""x"",""y""]"');
  });
  it('neutralises spreadsheet formulas in text but keeps negative numbers', () => {
    expect(toCsv([{ t: '=1+1', n: -5 }])).toBe("t,n\r\n'=1+1,-5");
  });
  it('gives an empty string for no rows', () => {
    expect(toCsv([])).toBe('');
  });
});
