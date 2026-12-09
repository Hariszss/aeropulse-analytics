import { expect, type Page } from '@playwright/test';

/** "€1,234.56" → 123456 (integer cents). */
export function eurToCents(text: string): number {
  const cleaned = text.replace(/[^\d.]/g, '');
  const [whole = '0', frac = '00'] = cleaned.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0').slice(0, 2));
}

export async function priceLines(page: Page) {
  const read = async (id: string) => eurToCents((await page.getByTestId(id).first().textContent()) ?? '');
  return {
    fare: await read('price-fare'),
    taxes: await read('price-taxes'),
    bags: await read('price-bags'),
    total: await read('price-total'),
  };
}

/** Collects every request that leaves the local site (there must be none). */
export function trackExternalRequests(page: Page, baseURL: string): string[] {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(baseURL) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
  });
  return external;
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'page must not scroll horizontally').toBeLessThanOrEqual(0);
}

export function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function selectFirstFlight(page: Page) {
  await expect(page.getByTestId('flight-card').first()).toBeVisible();
  await page.getByRole('button', { name: /^Select flight/ }).first().click();
}
