import { Link } from 'react-router-dom';
import { Disclaimer } from '../../components/Disclaimer';
import { DRAFT_BANNER, GRIEVANCE_URL, LEGAL_UPDATED } from '../../legal/version';

export default function Privacy() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-4 text-text dark:text-text-dark">
      <p role="note" className="rounded-card bg-warn/20 p-3 text-sm font-semibold">
        {DRAFT_BANNER}
      </p>
      <h1 className="text-[28px] font-semibold">Privacy policy</h1>
      <p className="text-sm text-muted dark:text-muted-dark">Last updated: {LEGAL_UPDATED}</p>

      <h2 className="text-xl font-semibold">What we collect and why</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Your email address, to sign you in.</li>
        <li>
          Your profile: date of birth, sex, height, activity level, goal, diet type, allergies and
          safety answers. We use these only to calculate your calorie and macro targets.
        </li>
        <li>
          Your food logs, weights and measurements, to show your progress and weekly check-ins.
        </li>
        <li>
          If you turn on Anime mode: the avatar features you pick (skin tone, hair, face shape,
          beard, glasses) and your avatar settings. A selfie, if you use one, is read only on your
          phone and is never uploaded or stored. This data is included in your export and deleted
          with your account.
        </li>
        <li>
          If you use training: your health questionnaire answers (PAR-Q), training programs,
          workouts and sets, and training suggestions. This data is included in your export and
          deleted with your account.
        </li>
        <li>
          If you use the suggested meal plan: the plans we build from your own foods and your
          targets, and the items in them. This data is included in your export and deleted with your
          account.
        </li>
        <li>
          If you share a recipe or use the community features: your public display name (only if you
          create one), the recipes you share with their ingredients and computed nutrition, your
          accuracy ratings, comments and reports. Shared recipes, and your comments, are visible to
          other signed-in users; a recipe is credited to your display name only if you choose that,
          otherwise it is shown as anonymous. Your ratings and reports are not shown to others. If
          you delete your account, your display name, ratings, comments and reports are deleted and
          your shared recipes stay as anonymous. This data is included in your export.
        </li>
        <li>
          If you make your profile public: your display name, role (self-declared, shown as not
          verified), short bio and follower count, and the list of people you follow (visible only
          to you). Profiles are anonymous by default; public mode needs your separate consent and you
          can switch back at any time. The people who follow you are not listed; only the number is shown. Included in
          your export and deleted with your account.
        </li>
        <li>
          When you scan a barcode, your browser sends only the barcode number to Open Food Facts (a
          non-profit in France), which sees your IP address. The camera picture never leaves your
          phone. The product we looked up is kept in a shared list with no link to you.
        </li>
        <li>If you opt in, a daily reminder notification. You can turn it off at any time.</li>
        <li>Error reports that contain no personal data, so we can fix bugs.</li>
      </ul>
      <p>We do not sell your data, share it for ads, or use it for anything else.</p>

      <h2 className="text-xl font-semibold">Your public profile</h2>
      <p>
        By default your profile is anonymous: other users cannot see it, find it in search or follow
        you. If you turn public mode on (after you agree to the separate consent), other signed-in
        users can see your display name, role, short bio and follower count, and can find and follow
        you. Recipes you shared with your name still show your name in anonymous mode. Switching
        back to anonymous hides your profile again and removes your public consent record.
      </p>

      <h2 className="text-xl font-semibold">Who processes your data</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Supabase: database and sign-in, hosted in Mumbai (India).</li>
        <li>Cloudflare: serves the app.</li>
        <li>Sentry: error reports without personal data. May be processed outside India.</li>
        <li>Resend: account emails such as your sign-in link. May be processed outside India.</li>
      </ul>

      <h2 className="text-xl font-semibold">How long we keep it</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Items you delete are removed permanently after 30 days.</li>
        <li>
          If you do not use the app for 3 years, we erase your account. We email you 48 hours
          before.
        </li>
        <li>Database backups are kept for 30 days.</li>
        <li>Access logs are kept for 1 year.</li>
      </ul>

      <h2 className="text-xl font-semibold">Your rights</h2>
      <p>
        You can see and download your data, correct it, withdraw your consent, and delete your
        account from Settings. Withdrawing consent deletes your account, because the app cannot work
        without your data.
      </p>

      <h2 className="text-xl font-semibold">Complaints</h2>
      <p>
        Raise a grievance on our{' '}
        <a className="underline" href={GRIEVANCE_URL} target="_blank" rel="noopener noreferrer">
          GitHub Issues page
        </a>
        . Do not post personal data there. We reply within 90 days.
      </p>

      <h2 className="text-xl font-semibold">If something goes wrong</h2>
      <p>
        If your data is breached, we will tell you and the Data Protection Board of India within 72
        hours of finding out.
      </p>

      <nav aria-label="Legal" className="flex gap-4 text-sm underline">
        <Link to="/terms">Terms</Link>
        <Link to="/disclaimer">Disclaimer</Link>
      </nav>
      <Disclaimer />
    </main>
  );
}
