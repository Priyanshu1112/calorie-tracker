import { Link } from 'react-router-dom';
import { Disclaimer } from '../../components/Disclaimer';
import { DRAFT_BANNER, GRIEVANCE_URL, LEGAL_UPDATED } from '../../legal/version';

export default function Terms() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-4 text-text dark:text-text-dark">
      <p role="note" className="rounded-card bg-warn/20 p-3 text-sm font-semibold">
        {DRAFT_BANNER}
      </p>
      <h1 className="text-[28px] font-semibold">Terms of use</h1>
      <p className="text-sm text-muted dark:text-muted-dark">Last updated: {LEGAL_UPDATED}</p>

      <h2 className="text-xl font-semibold">Who can use the app</h2>
      <p>
        You must be 18 or older. You tell us your date of birth and we rely on it. If you give a
        false date of birth, you must stop using the app.
      </p>

      <h2 className="text-xl font-semibold">What the app is</h2>
      <p>
        Physique Coach is a free tool to log food and weight and to suggest calorie and training
        targets. It is not a medical device and it is not a dietitian or doctor. Suggestions are
        only suggestions; you decide what to do.
      </p>

      <h2 className="text-xl font-semibold">Your responsibilities</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Give correct information and keep your account safe.</li>
        <li>
          Talk to a doctor before changing your diet or exercise if you have a health condition.
        </li>
        <li>Do not misuse the app or try to access other people&apos;s data.</li>
      </ul>

      <h2 className="text-xl font-semibold">Shared recipes</h2>
      <p>
        You can share a recipe you made with other users. When you share it, you give every user of
        the app a free, worldwide, non-exclusive, perpetual licence to use, copy and adapt that
        recipe. The recipe name, ingredients and computed nutrition become public, shown with your
        display name or as anonymous, as you choose. If you delete your account, shared recipes stay
        but become anonymous.
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Content rules: no abuse or hate, no spam, and no false nutrition. Ratings and comments
          follow the same rules.
        </li>
        <li>
          We may hide or remove shared content, and suspend a user&apos;s right to post, for example
          after reports. Other users can report content.
        </li>
        <li>You can stop sharing a recipe at any time; it is then removed from the shared list.</li>
      </ul>

      <h2 className="text-xl font-semibold">Profiles and roles</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          A role such as trainer, dietitian or physiotherapist is declared by the user. We do not
          check it, and the app shows it as &quot;not verified&quot;. Do not rely on it as proof of
          a qualification.
        </li>
        <li>
          Impersonation and fake credentials are banned. We may remove a profile or suspend a user
          who pretends to be someone else or claims a qualification they do not have.
        </li>
      </ul>

      <h2 className="text-xl font-semibold">Free service, no promises</h2>
      <p>
        The app is free and has no ads. It is provided as it is, without any guarantee that it is
        always available, error free, or that it will give you a particular result.
      </p>

      <h2 className="text-xl font-semibold">Limit of liability</h2>
      <p>
        To the extent the law allows, we are not liable for any loss, injury or damage that comes
        from using the app or from acting on its suggestions. Nothing here limits rights that the
        law says cannot be limited.
      </p>

      <h2 className="text-xl font-semibold">Changes and contact</h2>
      <p>
        If we change these terms, we will ask you to agree again. Questions or complaints: our{' '}
        <a className="underline" href={GRIEVANCE_URL} target="_blank" rel="noopener noreferrer">
          GitHub Issues page
        </a>
        .
      </p>

      <nav aria-label="Legal" className="flex gap-4 text-sm underline">
        <Link to="/privacy">Privacy</Link>
        <Link to="/disclaimer">Disclaimer</Link>
      </nav>
      <Disclaimer />
    </main>
  );
}
