import type { Page } from '@playwright/test';

type ShotOptions = Parameters<Page['screenshot']>[0];

// Review screenshots are opt-in (SCREENSHOTS=1) so a plain run leaves the tree clean.
export async function shot(page: Page, options: ShotOptions): Promise<void> {
  if (process.env.SCREENSHOTS !== '1') return;
  await page.screenshot(options);
}
