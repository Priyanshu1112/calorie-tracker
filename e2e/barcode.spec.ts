import { test, expect } from '@playwright/test';
import type { Page, Request } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { addDays, localToday } from '../src/lib/dates';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { shot } from './support/shot';

const SHOT = 'docs/tasks/reports/screens/T-60';
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const GTIN = '4006381333931';
const NOT_FOUND = '5000112637922';
const FAKE_VIDEO = `${process.cwd()}/e2e/fixtures/ean13.y4m`;

// Chromium's fake camera plays a video of the EAN-13 picture; no real camera or OFF call is used.
test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${FAKE_VIDEO}`,
    ],
  },
});

const offBody = {
  status: 'success',
  product: {
    code: GTIN,
    product_name: 'Choco spread',
    brands: 'Acme',
    nutriments: {
      'energy-kcal_100g': 540,
      proteins_100g: 6,
      fat_100g: 31,
      carbohydrates_100g: 57,
    },
    serving_quantity: 15,
  },
};

type Admin = ReturnType<typeof adminClient>;

async function seedUser(admin: Admin) {
  const today = localToday(tz);
  const email = `scan-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const p = await admin.from('profiles').insert({
    user_id: userId,
    dob: '1998-01-01',
    sex: 'male',
    height_cm: 180,
    activity: 'moderate',
    goal: 'maintain',
    physique_goal: 'general',
    diet_type: 'veg',
    timezone: tz,
    consent_version: CONSENT_VERSION,
    consent_at: new Date().toISOString(),
  });
  if (p.error) throw p.error;
  const t = await admin.from('targets').insert({
    user_id: userId,
    date_from: addDays(today, -30),
    kcal: 2000,
    protein_g: 120,
    fat_g: 60,
    carbs_g: 250,
    source: 'manual',
  });
  if (t.error) throw t.error;
  return { userId, email };
}

async function cleanup(admin: Admin, userId: string) {
  await admin.from('food_logs').delete().eq('user_id', userId);
  await admin.from('user_foods').delete().eq('user_id', userId);
  await admin.auth.admin.deleteUser(userId);
}

async function openScan(page: Page) {
  await page.getByRole('button', { name: '+ Add to Snacks' }).click();
  await page.getByTestId('scan-barcode').click();
}

test('scan with the camera, add 30 g to snacks, no frame leaves the device', async ({ page }) => {
  const admin = adminClient();
  const { userId, email } = await seedUser(admin);
  await admin.from('off_products').delete().eq('barcode', GTIN);
  const requests: Request[] = [];
  page.on('request', (r) => requests.push(r));
  let offCalls = 0;
  await page.route('**/api/v3.6/product/**', async (route) => {
    offCalls += 1;
    expect(route.request().url()).toContain(`/product/${GTIN}.json`);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(offBody),
    });
  });
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);

    await openScan(page);
    await expect(
      page.getByText('The camera picture stays on this phone. Only the barcode number'),
    ).toBeVisible();
    await shot(page, { path: `${SHOT}-scan-light-360.png` });
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot(page, { path: `${SHOT}-scan-dark-360.png` });
    await page.emulateMedia({ colorScheme: 'light' });

    // Camera starts only after the tap; the fake camera shows the EAN-13 picture.
    expect(await page.evaluate('document.querySelector("video")?.srcObject === null')).toBe(true);
    await page.getByRole('button', { name: 'Start camera' }).click();
    await expect(page.getByText('Open Food Facts · not verified').first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('heading', { name: 'Choco spread' })).toBeVisible();
    expect(offCalls).toBe(1);
    await shot(page, { path: `${SHOT}-product-light-360.png` });
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot(page, { path: `${SHOT}-product-dark-360.png` });
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.getByRole('dialog').getByText('✓')).toHaveCount(0);

    await page.getByLabel('Unit').selectOption('g');
    for (let i = 0; i < 7; i++) await page.getByRole('button', { name: 'Decrease' }).click();
    await expect(page.getByRole('group', { name: 'Quantity' })).toContainText('30');
    await page.getByRole('button', { name: 'Add', exact: true }).click();

    const snacks = page.getByRole('region', { name: 'Snacks' });
    await expect(snacks.getByText('Choco spread')).toBeVisible();
    await expect(snacks.getByText(/not verified/)).toBeVisible();
    await expect(
      snacks.getByRole('list', { name: 'Snacks foods' }).getByText('162 kcal'),
    ).toBeVisible(); // 540 x 0.3

    // The log keeps the barcode and is unverified; the product is cached for everyone.
    const log = await admin.from('food_logs').select('*').eq('user_id', userId).single();
    const row = log.data as { off_barcode: string | null; unverified: boolean } | null;
    expect(row?.off_barcode).toBe(GTIN);
    expect(row?.unverified).toBe(true);
    const cached = await admin
      .from('off_products')
      .select('name, verified')
      .eq('barcode', GTIN)
      .single();
    expect(cached.data).toEqual({ name: 'Choco spread', verified: false });

    // No frame, image or video was uploaded: no large body, no image/video content type.
    for (const r of requests) {
      const body = r.postDataBuffer();
      expect(body?.length ?? 0, r.url()).toBeLessThan(2048);
      const type = (await r.headerValue('content-type')) ?? '';
      expect(type, r.url()).not.toMatch(/image|video/);
    }
  } finally {
    await admin.from('off_products').delete().eq('barcode', GTIN);
    await cleanup(admin, userId);
  }
});

test('typed barcode: not found opens the custom food form; offline disables scanning', async ({
  page,
  context,
}) => {
  const admin = adminClient();
  const { userId, email } = await seedUser(admin);
  await page.route('**/api/v3.6/product/**', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'failure', status_verbose: 'no code or invalid code' }),
    }),
  );
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);

    await openScan(page);
    await page.getByRole('button', { name: 'Type the barcode' }).click();
    await page.getByLabel('Barcode number').fill('5000112637923'); // bad check digit
    await page.getByRole('button', { name: 'Look up' }).click();
    await expect(page.getByText('That is not a valid barcode')).toBeVisible();
    await page.getByLabel('Barcode number').fill(NOT_FOUND);
    await page.getByRole('button', { name: 'Look up' }).click();
    await expect(page.getByText(/Not found on Open Food Facts/)).toBeVisible();
    await shot(page, { path: `${SHOT}-notfound-light-360.png` });
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot(page, { path: `${SHOT}-notfound-dark-360.png` });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.getByRole('button', { name: 'Add as my own food' }).click();
    await expect(page.getByText(`Barcode ${NOT_FOUND}`)).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue('');
    await page.getByRole('button', { name: 'Close' }).click();

    // Offline: the Scan barcode button is disabled.
    await page.getByRole('button', { name: '+ Add to Snacks' }).click();
    await context.setOffline(true);
    await expect(page.getByTestId('scan-barcode')).toBeDisabled();
    await context.setOffline(false);
  } finally {
    await cleanup(admin, userId);
  }
});
