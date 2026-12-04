import { describe, expect, it } from 'vitest';
import { normalizeDishName } from '../normalizeDishName';

describe('normalizeDishName', () => {
  it('lower-cases, strips punctuation, collapses spaces and trims (same as the SQL function)', () => {
    expect(normalizeDishName('  Dal,  TADKA!! ')).toBe('dal tadka');
  });
  it('treats differently written duplicates the same', () => {
    expect(normalizeDishName('dal  tadka!')).toBe(normalizeDishName('Dal Tadka'));
  });
  it('keeps Devanagari and digits', () => {
    expect(normalizeDishName('दाल तड़का 2')).toBe('दाल तड़का 2');
  });
  it('returns an empty string for punctuation only', () => {
    expect(normalizeDishName(' ?! ')).toBe('');
  });
});
