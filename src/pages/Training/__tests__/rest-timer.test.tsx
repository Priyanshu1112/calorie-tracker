import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RestTimer } from '../RestTimer';

const T0 = new Date('2026-01-05T10:00:00Z');

describe('RestTimer', () => {
  const vibrate = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
    vibrate.mockClear();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  const click = (name: string) =>
    act(() => {
      screen.getByRole('button', { name }).click();
    });

  it('counts down from 120 s: 30 s later shows 1:30, +15 s shows 1:45', () => {
    render(<RestTimer seconds={120} onSkip={() => undefined} />);
    expect(screen.getByText('2:00')).toBeInTheDocument();
    advance(30_000);
    expect(screen.getByText('1:30')).toBeInTheDocument();
    click('Plus 15 seconds');
    expect(screen.getByText('1:45')).toBeInTheDocument();
  });

  it('clamps the rest at 5:00 and at 30 s', () => {
    render(<RestTimer seconds={290} onSkip={() => undefined} />);
    click('Plus 15 seconds');
    click('Plus 15 seconds');
    expect(screen.getByText('5:00')).toBeInTheDocument();
    for (let i = 0; i < 30; i++) click('Minus 15 seconds');
    expect(screen.getByText('0:30')).toBeInTheDocument();
  });

  it('follows the clock, not ticks (tab sleep)', () => {
    render(<RestTimer seconds={120} onSkip={() => undefined} />);
    act(() => {
      vi.setSystemTime(new Date(T0.getTime() + 100_000));
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByText('0:20')).toBeInTheDocument();
  });

  it('vibrates once at 0 and says Rest done', () => {
    render(<RestTimer seconds={30} onSkip={() => undefined} />);
    advance(29_000);
    expect(vibrate).not.toHaveBeenCalled();
    advance(2_000);
    expect(screen.getByText('0:00')).toBeInTheDocument();
    expect(screen.getByText('Rest done')).toBeInTheDocument();
    advance(10_000);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(200);
  });

  it('Skip calls onSkip', async () => {
    vi.useRealTimers();
    const onSkip = vi.fn();
    render(<RestTimer seconds={120} onSkip={onSkip} />);
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
});
