import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GRIEVANCE_URL } from '../../../legal/version';
import Disclaimer from '../Disclaimer';
import Privacy from '../Privacy';
import Terms from '../Terms';

function renderPage(page: JSX.Element) {
  return render(<MemoryRouter>{page}</MemoryRouter>);
}

describe.each([
  ['Privacy', <Privacy key="p" />, 'Privacy policy'],
  ['Terms', <Terms key="t" />, 'Terms of use'],
  ['Disclaimer', <Disclaimer key="d" />, 'Disclaimer'],
])('%s page', (_name, page, heading) => {
  it('shows the draft banner and heading', () => {
    renderPage(page);
    expect(screen.getByText('Draft — not reviewed by a lawyer')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByText(/Last updated:/)).toBeInTheDocument();
    expect(screen.getByText('Not medical advice.')).toBeInTheDocument();
  });
});

describe('Privacy page content', () => {
  it('lists processors, retention and the grievance link', () => {
    renderPage(<Privacy />);
    for (const word of ['Supabase', 'Cloudflare', 'Sentry', 'Resend', '30 days', '3 years', '72']) {
      expect(screen.getAllByText(new RegExp(word)).length).toBeGreaterThan(0);
    }
    expect(screen.getByRole('link', { name: 'GitHub Issues page' })).toHaveAttribute(
      'href',
      GRIEVANCE_URL,
    );
  });
});

describe('Terms page content', () => {
  it('states 18+, not medical and limitation of liability', () => {
    renderPage(<Terms />);
    expect(screen.getByText(/You must be 18 or older/)).toBeInTheDocument();
    expect(screen.getByText(/not a medical device/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Limit of liability' })).toBeInTheDocument();
  });
});
