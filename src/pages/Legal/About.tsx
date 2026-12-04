import { Link } from 'react-router-dom';
import { Disclaimer as Footer } from '../../components/Disclaimer';
import sakugaLicense from '../../vendor/sakuga-vfx/LICENSE?raw';

const SAKUGA_REPO = 'https://github.com/finktheartist/sakuga-vfx';

export default function About() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-4 text-text dark:text-text-dark">
      <h1 className="text-[28px] font-semibold">About and licences</h1>

      <h2 className="text-xl font-semibold">Anime mode motion</h2>
      <p>
        Anime mode motion is based on Sakuga VFX by Justin Finkelman (MIT License).{' '}
        <a
          href={SAKUGA_REPO}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center underline"
        >
          Sakuga VFX on GitHub
        </a>
      </p>
      <pre
        aria-label="Sakuga VFX MIT licence text"
        className="overflow-x-auto whitespace-pre-wrap rounded-card bg-surface p-3 text-sm dark:bg-surface-dark"
      >
        {sakugaLicense}
      </pre>

      <h2 className="text-xl font-semibold">Food data</h2>
      <p>Food data: USDA FoodData Central (public domain).</p>

      <h2 className="text-xl font-semibold">Barcode data</h2>
      <p>
        Product data from{' '}
        <a
          href="https://world.openfoodfacts.org"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center underline"
        >
          Open Food Facts (openfoodfacts.org)
        </a>
        , available under the{' '}
        <a
          href="https://opendatacommons.org/licenses/odbl/1-0/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center underline"
        >
          Open Database License (ODbL)
        </a>
        . Our copy of the products we looked up is kept in a separate table and can be shared under
        the same licence.
      </p>
      <p>Barcode reading uses ZXing (Apache License 2.0).</p>

      <nav aria-label="Legal" className="flex gap-4 text-sm underline">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/disclaimer">Disclaimer</Link>
      </nav>
      <Footer />
    </main>
  );
}
