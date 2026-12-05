import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { draftKey, useDraft } from '../useDraft';

const wrapper =
  (path: string) =>
  ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  );

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('useDraft', () => {
  it('starts with the initial value and saves changes under route + form id', () => {
    const { result } = renderHook(() => useDraft('weight', { kg: '' }), {
      wrapper: wrapper('/weight'),
    });
    expect(result.current[0]).toEqual({ kg: '' });
    act(() => result.current[1]({ kg: '72.5' }));
    expect(result.current[0]).toEqual({ kg: '72.5' });
    expect(window.sessionStorage.getItem(draftKey('/weight', 'weight'))).toBe('{"kg":"72.5"}');
  });

  it('restores a saved draft on mount', () => {
    window.sessionStorage.setItem(draftKey('/weight', 'weight'), '{"kg":"80"}');
    const { result } = renderHook(() => useDraft('weight', { kg: '' }), {
      wrapper: wrapper('/weight'),
    });
    expect(result.current[0]).toEqual({ kg: '80' });
  });

  it('keeps drafts of different routes and forms apart', () => {
    window.sessionStorage.setItem(draftKey('/other', 'weight'), '{"kg":"80"}');
    window.sessionStorage.setItem(draftKey('/weight', 'notes'), '{"kg":"81"}');
    const { result } = renderHook(() => useDraft('weight', { kg: '' }), {
      wrapper: wrapper('/weight'),
    });
    expect(result.current[0]).toEqual({ kg: '' });
  });

  it('clear() removes the draft and resets to the initial value', () => {
    const { result } = renderHook(() => useDraft('c', 'x'), { wrapper: wrapper('/a') });
    act(() => result.current[1]((p) => `${p}y`));
    expect(result.current[0]).toBe('xy');
    act(() => result.current[2]());
    expect(result.current[0]).toBe('x');
    expect(window.sessionStorage.getItem(draftKey('/a', 'c'))).toBeNull();
  });

  it('ignores corrupt JSON, wrong types and unknown fields', () => {
    window.sessionStorage.setItem(draftKey('/a', 'bad'), '{not json');
    window.sessionStorage.setItem(draftKey('/a', 'type'), '"text"');
    window.sessionStorage.setItem(draftKey('/a', 'obj'), '{"kg":5,"note":"hi","evil":"x"}');
    const bad = renderHook(() => useDraft('bad', 1), { wrapper: wrapper('/a') });
    const type = renderHook(() => useDraft('type', 1), { wrapper: wrapper('/a') });
    const obj = renderHook(() => useDraft('obj', { kg: '', note: '' }), {
      wrapper: wrapper('/a'),
    });
    expect(bad.result.current[0]).toBe(1);
    expect(type.result.current[0]).toBe(1);
    expect(obj.result.current[0]).toEqual({ kg: '', note: 'hi' });
  });

  it('uses the guard when given', () => {
    window.sessionStorage.setItem(draftKey('/a', 'g'), '42');
    const isSmall = (v: unknown): v is number => typeof v === 'number' && v < 10;
    const { result } = renderHook(() => useDraft('g', 0, isSmall), { wrapper: wrapper('/a') });
    expect(result.current[0]).toBe(0);
  });

  it('still works when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useDraft('s', 'a'), { wrapper: wrapper('/a') });
    act(() => result.current[1]('b'));
    expect(result.current[0]).toBe('b');
    act(() => result.current[2]());
    expect(result.current[0]).toBe('a');
  });
});
