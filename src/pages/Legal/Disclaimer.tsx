import { Link } from 'react-router-dom';
import { Disclaimer as Footer } from '../../components/Disclaimer';
import { DRAFT_BANNER, LEGAL_UPDATED } from '../../legal/version';

export default function Disclaimer() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-4 text-text dark:text-text-dark">
      <p role="note" className="rounded-card bg-warn/20 p-3 text-sm font-semibold">
        {DRAFT_BANNER}
      </p>
      <h1 className="text-[28px] font-semibold">Disclaimer</h1>
      <p className="text-sm text-muted dark:text-muted-dark">Last updated: {LEGAL_UPDATED}</p>

      <h2 className="text-xl font-semibold">Not medical advice</h2>
      <p>
        Physique Coach gives general information based on common formulas. It is not medical advice,
        a diagnosis or a treatment, and it is not a replacement for a doctor or a registered
        dietitian.
      </p>

      <h2 className="text-xl font-semibold">Check with a doctor first</h2>
      <p>
        See a doctor before you change your diet or start training if you have a medical condition,
        are pregnant or breastfeeding, or have or had an eating disorder.
      </p>

      <h2 className="text-xl font-semibold">Food data can be wrong</h2>
      <p>
        Calories and nutrients are estimates. Items marked with a tick come from a checked source;
        others may be less accurate. Check labels if you have an allergy.
      </p>

      <h2 className="text-xl font-semibold">Stop if it feels wrong</h2>
      <p>
        Stop and get medical help if you feel unwell, dizzy or in pain. In an emergency, call your
        local emergency number.
      </p>

      <nav aria-label="Legal" className="flex gap-4 text-sm underline">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
      </nav>
      <Footer />
    </main>
  );
}
