import { useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '../Button';
import { Card } from '../Card';
import { Input } from '../Input';
import { Select } from '../Select';
import { NumberStepper } from '../NumberStepper';
import { BottomSheet } from '../BottomSheet';
import { ToastProvider, useToast } from '../Toast';
import { ProgressRing } from '../ProgressRing';
import { MacroBar } from '../MacroBar';
import { EmptyState } from '../EmptyState';
import { OfflineChip } from '../OfflineChip';
import { BottomNav } from '../BottomNav';
import { Disclaimer } from '../Disclaimer';

describe('Button', () => {
  it('renders children', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });
  it('loading disables the button and blocks clicks', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn).toBeDisabled();
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Card / EmptyState / OfflineChip / Disclaimer', () => {
  it('renders Card content', () => {
    render(<Card>Hello</Card>);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
  it('renders EmptyState with action', () => {
    render(<EmptyState title="Nothing yet" text="Add a food" action={<button>Add</button>} />);
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });
  it('renders OfflineChip text', () => {
    render(<OfflineChip />);
    expect(screen.getByText('Offline')).toBeInTheDocument();
  });
  it('renders Disclaimer text', () => {
    render(<Disclaimer />);
    expect(screen.getByText('Not medical advice.')).toBeInTheDocument();
  });
});

describe('Input / Select', () => {
  it('Input is labelled and shows error', () => {
    render(<Input label="Weight" error="Enter a number" />);
    expect(screen.getByLabelText('Weight')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a number')).toBeInTheDocument();
  });
  it('Select is labelled and lists options', () => {
    render(
      <Select
        label="Unit"
        options={[
          { value: 'g', label: 'g' },
          { value: 'cup', label: 'cup' },
        ]}
      />,
    );
    expect(screen.getByLabelText('Unit')).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });
});

describe('NumberStepper', () => {
  function Harness({ start }: { start: number }) {
    const [v, setV] = useState(start);
    return <NumberStepper value={v} onChange={setV} min={0} max={3} step={1} />;
  }
  it('clamps at max', async () => {
    render(<Harness start={2} />);
    await userEvent.click(screen.getByRole('button', { name: 'Increase' }));
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
  });
  it('clamps at min', async () => {
    render(<Harness start={1} />);
    await userEvent.click(screen.getByRole('button', { name: 'Decrease' }));
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Decrease' })).toBeDisabled();
  });
  it('clamps an out-of-range step result', async () => {
    const onChange = vi.fn();
    render(<NumberStepper value={2} onChange={onChange} min={0} max={3} step={5} />);
    await userEvent.click(screen.getByRole('button', { name: 'Increase' }));
    expect(onChange).toHaveBeenCalledWith(3);
  });
});

describe('BottomSheet', () => {
  it('renders nothing when closed', () => {
    render(
      <BottomSheet open={false} onClose={() => {}} title="Add food">
        body
      </BottomSheet>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('is an accessible modal dialog with focus inside', () => {
    render(
      <BottomSheet open onClose={() => {}} title="Add food">
        body
      </BottomSheet>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Add food' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveFocus();
  });
  it('Esc calls onClose', async () => {
    const onClose = vi.fn();
    render(
      <BottomSheet open onClose={onClose} title="Add food">
        body
      </BottomSheet>,
    );
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('backdrop click calls onClose', async () => {
    const onClose = vi.fn();
    render(
      <BottomSheet open onClose={onClose} title="Add food">
        body
      </BottomSheet>,
    );
    await userEvent.click(screen.getByTestId('sheet-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Toast', () => {
  function Trigger() {
    const toast = useToast();
    return <button onClick={() => toast.show('Saved', 'success')}>go</button>;
  }
  it('shows a message in a polite live region and hides after 4 s', () => {
    vi.useFakeTimers();
    try {
      render(
        <ToastProvider>
          <Trigger />
        </ToastProvider>,
      );
      act(() => screen.getByText('go').click());
      expect(screen.getByText('Saved')).toBeInTheDocument();
      expect(screen.getByText('Saved').parentElement).toHaveAttribute('aria-live', 'polite');
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
  it('useToast outside provider throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger />)).toThrow();
    spy.mockRestore();
  });
});

describe('ProgressRing / MacroBar', () => {
  it('ProgressRing shows remaining and label', () => {
    render(<ProgressRing value={500} max={2000} label="kcal left" />);
    expect(screen.getByText('1500')).toBeInTheDocument();
    expect(screen.getByText('kcal left')).toBeInTheDocument();
  });
  it('ProgressRing handles max 0 without NaN', () => {
    render(<ProgressRing value={0} max={0} label="kcal left" />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });
  it('MacroBar exposes progress values', () => {
    render(<MacroBar label="Protein" value={50} max={100} />);
    expect(screen.getByRole('progressbar', { name: 'Protein' })).toHaveAttribute(
      'aria-valuenow',
      '50',
    );
  });
});

describe('BottomNav', () => {
  const items = ['Today', 'Foods', 'Weight', 'Check-in', 'Settings'].map((l) => ({
    key: l.toLowerCase(),
    label: l,
    icon: '•',
  }));
  it('renders 5 items, marks active, and calls onSelect', async () => {
    const onSelect = vi.fn();
    render(<BottomNav items={items} activeKey="today" onSelect={onSelect} />);
    expect(screen.getAllByRole('button')).toHaveLength(5);
    expect(screen.getByRole('button', { name: /Today/ })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: /Weight/ }));
    expect(onSelect).toHaveBeenCalledWith('weight');
  });
  it('shows a badge only on items that ask for one', () => {
    const withBadge = items.map((i) => (i.key === 'check-in' ? { ...i, badge: true } : i));
    const { rerender } = render(<BottomNav items={items} activeKey="today" onSelect={vi.fn()} />);
    expect(screen.queryByTestId('badge-check-in')).toBeNull();
    rerender(<BottomNav items={withBadge} activeKey="today" onSelect={vi.fn()} />);
    expect(screen.getByTestId('badge-check-in')).toBeInTheDocument();
  });
});
