import { act, render, renderHook, screen } from '@testing-library/react';
import { Button } from '../Button';
import { useOnline } from '../../hooks/useOnline';

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value });
  window.dispatchEvent(new Event(value ? 'online' : 'offline'));
}

afterEach(() => act(() => setNavigatorOnline(true)));

describe('useOnline', () => {
  it('follows online/offline events', () => {
    const { result } = renderHook(() => useOnline());
    expect(result.current).toBe(true);
    act(() => setNavigatorOnline(false));
    expect(result.current).toBe(false);
    act(() => setNavigatorOnline(true));
    expect(result.current).toBe(true);
  });
});

describe('Button needsInternet', () => {
  it('is disabled and says "Needs internet" while offline, normal when online', () => {
    render(<Button needsInternet>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    act(() => setNavigatorOnline(false));
    expect(screen.getByRole('button', { name: 'Needs internet' })).toBeDisabled();
    act(() => setNavigatorOnline(true));
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('ignores connectivity when needsInternet is not set', () => {
    render(<Button>Back</Button>);
    act(() => setNavigatorOnline(false));
    expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled();
  });
});
