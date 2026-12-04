import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';

export interface ConsentState {
  agreed: boolean;
  reminders: boolean;
}

interface Props {
  value: ConsentState;
  onChange: (patch: Partial<ConsentState>) => void;
  onNext: () => void;
  saving?: boolean;
  nextLabel?: string;
  // Shown when consent is asked again after the legal text changed.
  intro?: string;
}

const ITEMS = [
  {
    id: 'a',
    text: 'We store your profile and body data to calculate your targets.',
    required: true,
  },
  { id: 'b', text: 'We store your food and weight logs.', required: true },
  {
    id: 'c',
    text: 'If you turn on Anime mode: the avatar features you pick (skin tone, hair, face shape, beard, glasses) and your avatar settings. A selfie, if you use one, is read only on your phone and is never uploaded or stored.',
    required: false,
  },
  {
    id: 'e',
    text: 'If you use training: your health questionnaire answers, training programs, workouts and sets, and training suggestions.',
    required: false,
  },
  {
    id: 'f',
    text: 'If you scan a barcode: your browser sends only the barcode number to Open Food Facts, which sees your IP address. The camera picture never leaves your phone.',
    required: false,
  },
  {
    id: 'g',
    text: 'If you share a recipe with the community: the recipe name, ingredients and computed nutrition become public, credited to your display name or shown as anonymous (your choice). Anyone using the app may view, copy and use shared recipes. If you delete your account, shared recipes stay but become anonymous.',
    required: false,
  },
  {
    id: 'h',
    text: 'If you make your profile public: your display name, role, short bio and follower count are visible to other users and you appear in search. You can switch back to anonymous at any time.',
    required: false,
  },
  { id: 'd', text: 'We send error reports that contain no personal data.', required: false },
];

export default function StepConsent({
  value,
  onChange,
  onNext,
  saving = false,
  nextLabel = 'Agree and continue',
  intro,
}: Props) {
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.agreed) onNext();
      }}
    >
      <h1 className="text-[28px] font-semibold">Your data and consent</h1>
      {intro && <p className="text-sm">{intro}</p>}
      <p className="text-sm text-muted dark:text-muted-dark">
        Read how we use your data. You can withdraw consent any time in Settings; that deletes your
        account.
      </p>
      <ul className="flex flex-col gap-2" aria-label="What you agree to">
        {ITEMS.map((i) => (
          <li key={i.id} className="rounded-card bg-surface p-3 dark:bg-surface-dark">
            {i.text}{' '}
            {i.required && (
              <span className="text-sm text-muted dark:text-muted-dark">(required)</span>
            )}
          </li>
        ))}
      </ul>
      <label className="flex min-h-[44px] items-center gap-3 rounded-card bg-surface p-3 dark:bg-surface-dark">
        <input
          type="checkbox"
          className="h-5 w-5 accent-primary"
          checked={value.reminders}
          onChange={(e) => onChange({ reminders: e.target.checked })}
        />
        <span>Send me a daily reminder to log (optional, set up later in Settings)</span>
      </label>
      <nav aria-label="Legal documents" className="flex gap-4 text-sm underline">
        <Link to="/privacy" target="_blank" rel="noopener noreferrer">
          Privacy policy
        </Link>
        <Link to="/terms" target="_blank" rel="noopener noreferrer">
          Terms
        </Link>
        <Link to="/disclaimer" target="_blank" rel="noopener noreferrer">
          Disclaimer
        </Link>
      </nav>
      <label className="flex min-h-[44px] items-center gap-3">
        <input
          type="checkbox"
          className="h-5 w-5 accent-primary"
          checked={value.agreed}
          onChange={(e) => onChange({ agreed: e.target.checked })}
        />
        <span>I am 18 or older and agree</span>
      </label>
      <div className="mt-auto">
        <Button type="submit" className="w-full" disabled={!value.agreed} loading={saving}>
          {nextLabel}
        </Button>
      </div>
    </form>
  );
}
