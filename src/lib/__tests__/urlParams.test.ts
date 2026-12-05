import { describe, expect, it } from 'vitest';
import { parseEnumParam, parseOptionalEnumParam, withParam } from '../urlParams';

const TABS = ['foods', 'recipes'] as const;

describe('parseEnumParam', () => {
  it('returns an allowed value', () => {
    expect(parseEnumParam('recipes', TABS, 'foods')).toBe('recipes');
  });
  it('falls back on missing, unknown or wrong-case values', () => {
    expect(parseEnumParam(null, TABS, 'foods')).toBe('foods');
    expect(parseEnumParam('admin', TABS, 'foods')).toBe('foods');
    expect(parseEnumParam('Recipes', TABS, 'foods')).toBe('foods');
    expect(parseEnumParam('', TABS, 'foods')).toBe('foods');
  });
});

describe('parseOptionalEnumParam', () => {
  it('returns the value or null', () => {
    expect(parseOptionalEnumParam('trainer', ['trainer', 'dietitian'])).toBe('trainer');
    expect(parseOptionalEnumParam('user', ['trainer', 'dietitian'])).toBeNull();
    expect(parseOptionalEnumParam(null, ['trainer'])).toBeNull();
  });
});

describe('withParam', () => {
  it('sets a non-default value and keeps other params', () => {
    const next = withParam(new URLSearchParams('q=ann'), 'tab', 'recipes', 'foods');
    expect(next.toString()).toBe('q=ann&tab=recipes');
  });
  it('removes the key for default, null or empty values', () => {
    const p = new URLSearchParams('tab=recipes&q=x');
    expect(withParam(p, 'tab', 'foods', 'foods').toString()).toBe('q=x');
    expect(withParam(p, 'tab', null).toString()).toBe('q=x');
    expect(withParam(p, 'q', '').toString()).toBe('tab=recipes');
  });
  it('does not mutate the input', () => {
    const p = new URLSearchParams('tab=recipes');
    withParam(p, 'tab', null);
    expect(p.toString()).toBe('tab=recipes');
  });
});
