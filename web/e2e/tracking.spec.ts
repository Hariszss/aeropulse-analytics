import { expect, test, type Page } from '@playwright/test';
import { validateDataLayerEvent, validateSequence } from '../src/analytics/validate';
import { priceLines, selectFirstFlight, trackExternalRequests } from './helpers';

type DLEvent = Record<string, any>;

/** Event pushes in window.dataLayer (consent commands and reset pushes excluded). */
async function dataLayerEvents(page: Page): Promise<DLEvent[]> {
  return page.evaluate(() =>
    (window.dataLayer ?? [])
      .filter((x) => Object.prototype.toString.call(x) !== '[object Arguments]' && typeof (x as { event?: unknown }).event === 'string')
      .map((x) => JSON.parse(JSON.stringify(x))),
  );
}

async function consentCommands(page: Page): Promise<unknown[][]> {
  return page.evaluate(() =>
    (window.dataLayer ?? []).filter((x) => Object.prototype.toString.call(x) === '[object Arguments]').map((a) => Array.from(a as IArguments)),
  );
}

const names = (events: DLEvent[]) => events.map((e) => e.event);
const banner = (page: Page) => page.getByRole('region', { name: 'Analytics consent' });

async function oneWayBooking(page: Page) {
  await page.getByRole('button', { name: 'Search flights' }).click();
  await selectFirstFlight(page);
  await page.getByRole('button', { name: 'Select Economy Standard' }).click();
  await page.getByRole('button', { name: 'Add a bag for Passenger 1' }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Review and complete your demo booking' })).toBeVisible();
  const total = (await priceLines(page)).total;
  await page.getByRole('button', { name: 'Complete demo booking' }).click();
  const reference = (await page.getByTestId('booking-reference').textContent())!.trim();
  return { total, reference };
}

test('consent is off by default; rejecting keeps the booking working and pushes nothing', async ({ page, baseURL }) => {
  const external = trackExternalRequests(page, baseURL!);
  await page.goto('/');
  await expect(banner(page)).toBeVisible();
  await expect(banner(page).getByRole('button', { name: 'Accept analytics' })).toHaveClass(/button--secondary/);
  await expect(banner(page).getByRole('button', { name: 'Reject analytics' })).toHaveClass(/button--secondary/);
  expect((await consentCommands(page))[0]).toEqual(['consent', 'default', expect.objectContaining({ analytics_storage: 'denied' })]);

  await banner(page).getByRole('button', { name: 'Reject analytics' }).click();
  await expect(banner(page)).toBeHidden();
  const { reference } = await oneWayBooking(page);
  expect(reference).toMatch(/^[A-Z2-9]{6}$/);

  expect(await dataLayerEvents(page)).toEqual([]);
  const storage = await page.evaluate(() => ({
    session: sessionStorage.getItem('aeropulse.analytics.v1'),
    consent: JSON.parse(localStorage.getItem('aeropulse.consent.v1') ?? '{}').status,
  }));
  expect(storage).toEqual({ session: null, consent: 'denied' });

  // The local inspector still explains what would have been tracked, marked as not pushed.
  await page.getByRole('link', { name: 'Analytics', exact: true }).click();
  await expect(page.locator('[data-testid="inspector-event"][data-event="purchase"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="inspector-event"]:not([data-status="not_pushed_no_consent"])')).toHaveCount(0);
  expect(external, 'no requests may leave the site').toEqual([]);
});

test('one-way booking with consent: valid event sequence, correct value, one purchase after refresh and back', async ({ page, baseURL }) => {
  const external = trackExternalRequests(page, baseURL!);
  await page.goto('/');
  await banner(page).getByRole('button', { name: 'Accept analytics' }).click();
  await expect(banner(page)).toBeHidden();
  const { total, reference } = await oneWayBooking(page);

  const events = await dataLayerEvents(page);
  // The search page view happened before consent, so it is (correctly) not in the dataLayer.
  expect(names(events)).toEqual([
    'search',
    'page_view',
    'view_item_list',
    'select_item',
    'page_view',
    'select_fare',
    'page_view',
    'add_to_cart',
    'page_view',
    'begin_checkout',
    'purchase',
    'page_view',
  ]);
  for (const e of events) expect(validateDataLayerEvent(e), e.event).toEqual([]);
  expect(validateSequence(events)).toEqual([]);
  expect(new Set(events.map((e) => e.demo_session_id)).size).toBe(1);
  expect(events.every((e) => e.traffic_type === 'qa' && e.data_origin === 'demo_live')).toBe(true);

  const purchase = events.find((e) => e.event === 'purchase')!;
  expect(purchase.ecommerce.transaction_id).toBe(reference);
  expect(Math.round(purchase.ecommerce.value * 100)).toBe(total);
  expect(Math.round(events.find((e) => e.event === 'begin_checkout')!.ecommerce.value * 100)).toBe(total);

  // Refreshing the confirmation page is a new page view, never a new purchase.
  const lastSeq = events.at(-1)!.event_seq;
  await page.reload();
  await expect(page.getByTestId('booking-reference')).toHaveText(reference);
  let after = await dataLayerEvents(page);
  expect(names(after)).toEqual(['page_view']);
  expect(after[0]!.event_seq).toBe(lastSeq + 1); // same demo session continues across the refresh

  await page.goBack();
  await expect(page.getByTestId('booking-reference')).toHaveText(reference);
  after = await dataLayerEvents(page);
  expect(names(after)).not.toContain('purchase');
  expect(external, 'no requests may leave the site').toEqual([]);
});

test('return booking for two passengers: bag add/remove events and quantities match the booking', async ({ page }) => {
  await page.goto('/');
  await banner(page).getByRole('button', { name: 'Accept analytics' }).click();
  await page.getByRole('radio', { name: 'Return' }).check();
  await page.getByLabel('Passengers').selectOption('2');
  await page.getByRole('button', { name: 'Search flights' }).click();
  await selectFirstFlight(page);
  await expect(page.getByRole('heading', { name: 'Choose your return flight' })).toBeVisible();
  await selectFirstFlight(page);
  await page.getByRole('button', { name: 'Select Economy Light' }).click();
  const addP2 = page.getByRole('button', { name: 'Add a bag for Passenger 2' });
  await addP2.click();
  await addP2.click();
  await page.getByRole('button', { name: 'Remove a bag for Passenger 2' }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  const total = (await priceLines(page)).total;

  const events = await dataLayerEvents(page);
  for (const e of events) expect(validateDataLayerEvent(e), e.event).toEqual([]);
  expect(validateSequence(events)).toEqual([]);
  expect(names(events).filter((n) => n === 'select_item' || n === 'view_item_list')).toEqual(['view_item_list', 'select_item', 'view_item_list', 'select_item']);

  const bagEvents = events.filter((e) => e.event === 'add_to_cart' || e.event === 'remove_from_cart');
  expect(bagEvents.map((e) => [e.event, e.ecommerce.items[0].quantity, e.ecommerce.value])).toEqual([
    ['add_to_cart', 1, 64],
    ['add_to_cart', 1, 64],
    ['remove_from_cart', 1, 64],
  ]);

  const checkout = events.find((e) => e.event === 'begin_checkout')!;
  expect(Math.round(checkout.ecommerce.value * 100)).toBe(total);
  expect(checkout.event_params).toMatchObject({ trip_type: 'return', passengers: 2, fare_family: 'light', extra_bags: 1 });
  expect(checkout.ecommerce.items.map((i: DLEvent) => [i.item_category2 ?? i.item_category, i.quantity])).toEqual([
    ['outbound', 2],
    ['inbound', 2],
    ['baggage', 1],
  ]);
});

test('withdrawing consent stops tracking and deletes the analytics session', async ({ page }) => {
  await page.goto('/');
  await banner(page).getByRole('button', { name: 'Accept analytics' }).click();
  await page.getByRole('button', { name: 'Search flights' }).click();
  await expect(page.getByTestId('flight-card').first()).toBeVisible();
  expect(names(await dataLayerEvents(page))).toContain('search');
  expect(await page.evaluate(() => sessionStorage.getItem('aeropulse.analytics.v1'))).not.toBeNull();

  await page.getByRole('button', { name: 'Privacy settings' }).click();
  await expect(banner(page)).toContainText('Current choice: accepted');
  await banner(page).getByRole('button', { name: 'Reject analytics' }).click();
  const before = (await dataLayerEvents(page)).length;

  await selectFirstFlight(page);
  await page.getByRole('button', { name: 'Select Economy Light' }).click();
  expect((await dataLayerEvents(page)).length).toBe(before);
  expect((await consentCommands(page)).at(-1)).toEqual(['consent', 'update', { analytics_storage: 'denied' }]);
  expect(await page.evaluate(() => sessionStorage.getItem('aeropulse.analytics.v1'))).toBeNull();
});

test('event inspector matches the dataLayer and can be cleared', async ({ page }) => {
  await page.goto('/');
  await banner(page).getByRole('button', { name: 'Accept analytics' }).click();
  const { reference } = await oneWayBooking(page);
  await page.getByRole('link', { name: 'See the tracking events this booking created' }).click();
  await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible();
  await expect(page.getByTestId('consent-status')).toHaveText('accepted');

  const pushed = names(await dataLayerEvents(page));
  const shown = await page.locator('[data-testid="inspector-event"][data-status="pushed"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-event')));
  expect(shown).toEqual(pushed);

  const purchaseRow = page.locator('[data-event="purchase"]');
  await expect(purchaseRow).toContainText('Schema valid');
  await purchaseRow.getByText('Parameters (JSON)').click();
  await expect(purchaseRow.locator('pre')).toContainText(`"transaction_id": "${reference}"`);

  await page.getByRole('button', { name: 'Clear display' }).click();
  await expect(page.getByText('No events yet.')).toBeVisible();
});
