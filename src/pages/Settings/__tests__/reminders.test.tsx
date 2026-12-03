import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { ToastProvider } from '../../../components/Toast';

vi.mock('../../../api/push', () => ({
  getSubscription: vi.fn(),
  saveSubscription: vi.fn(),
  updateRemindAt: vi.fn(),
  removeSubscription: vi.fn(),
}));

import Reminders, { urlBase64ToBytes } from '../Reminders';

describe('Reminders', () => {
  it('says so when the browser has no PushManager', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <Reminders />
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText("Reminders aren't supported on this browser.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn on reminders' })).toBeNull();
  });

  it('decodes URL-safe base64 to bytes', () => {
    expect(Array.from(urlBase64ToBytes('-_8'))).toEqual([251, 255]);
  });
});
