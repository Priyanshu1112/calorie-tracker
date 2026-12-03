import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import StepConsent from '../StepConsent';

function setup(agreed: boolean) {
  const onChange = vi.fn();
  const onNext = vi.fn();
  render(
    <MemoryRouter>
      <StepConsent value={{ agreed, reminders: false }} onChange={onChange} onNext={onNext} />
    </MemoryRouter>,
  );
  return { onChange, onNext };
}

describe('StepConsent', () => {
  it('lists the items and links to the legal pages', () => {
    setup(false);
    expect(screen.getByText(/store your profile and body data/)).toBeInTheDocument();
    expect(screen.getByText(/store your food and weight logs/)).toBeInTheDocument();
    expect(screen.getByText(/error reports that contain no personal data/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute(
      'href',
      '/privacy',
    );
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
  });

  it('blocks Agree until the 18+ box is ticked', () => {
    setup(false);
    expect(screen.getByRole('button', { name: 'Agree and continue' })).toBeDisabled();
  });

  it('continues once agreed', async () => {
    const { onNext } = setup(true);
    await userEvent.click(screen.getByRole('button', { name: 'Agree and continue' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('reports the ticks, and the reminder toggle is separate', async () => {
    const { onChange } = setup(false);
    await userEvent.click(screen.getByLabelText('I am 18 or older and agree'));
    expect(onChange).toHaveBeenCalledWith({ agreed: true });
    await userEvent.click(screen.getByLabelText(/daily reminder/));
    expect(onChange).toHaveBeenCalledWith({ reminders: true });
  });
});
