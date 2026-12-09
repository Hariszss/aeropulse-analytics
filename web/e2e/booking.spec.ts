import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, isoDaysFromToday, priceLines, selectFirstFlight, trackExternalRequests } from './helpers';

const REFERENCE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;

test('one-way booking with default search completes end to end', async ({ page, baseURL }) => {
  const external = trackExternalRequests(page, baseURL!);

  await page.goto('/');
  await expect(page.getByRole('note').filter({ hasText: 'AeroPulse Air is a fictional airline' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Search flights' }).click();

  await expect(page).toHaveURL(/\/book\/flights\/outbound$/);
  await expect(page.getByRole('heading', { name: 'Choose your outbound flight' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await selectFirstFlight(page);

  await expect(page).toHaveURL(/\/book\/fare$/);
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Select Economy Standard' }).click();

  await expect(page).toHaveURL(/\/book\/extras$/);
  await page.getByRole('button', { name: 'Add a bag for Passenger 1' }).click();
  const extras = await priceLines(page);
  expect(extras.bags).toBe(3200);
  expect(extras.total).toBe(extras.fare + extras.taxes + extras.bags);
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Continue to checkout' }).click();

  await expect(page).toHaveURL(/\/book\/checkout$/);
  const checkout = await priceLines(page);
  expect(checkout).toEqual(extras);
  // No personal or payment data is requested anywhere in checkout.
  await expect(page.locator('main input, main textarea')).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Complete demo booking' }).click();

  await expect(page).toHaveURL(/\/book\/confirmation$/);
  const reference = (await page.getByTestId('booking-reference').textContent())!.trim();
  expect(reference).toMatch(REFERENCE);
  expect((await priceLines(page)).total).toBe(checkout.total);
  await expectNoHorizontalOverflow(page);

  // Refresh keeps the same booking; it is not re-created.
  await page.reload();
  await expect(page.getByTestId('booking-reference')).toHaveText(reference);

  // Going back cannot reopen checkout for a second confirmation.
  await page.goBack();
  await expect(page).toHaveURL(/\/book\/confirmation$/);
  await expect(page.getByTestId('booking-reference')).toHaveText(reference);

  await page.getByRole('button', { name: 'Start a new booking' }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(external, 'no requests may leave the site').toEqual([]);
});

test('return trip for two passengers with baggage added and removed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Return' }).check();
  await page.getByLabel('Passengers').selectOption('2');
  await expect(page.locator('#returnDate')).toBeVisible();
  await page.getByRole('button', { name: 'Search flights' }).click();

  await expect(page.getByRole('heading', { name: 'Choose your outbound flight' })).toBeVisible();
  await selectFirstFlight(page);
  await expect(page).toHaveURL(/\/book\/flights\/return$/);
  await expect(page.getByRole('heading', { name: 'Choose your return flight' })).toBeVisible();
  await expect(page.getByText(/Athens \(ATH\) → Amsterdam \(AMS\)/)).toBeVisible();
  await selectFirstFlight(page);

  await expect(page).toHaveURL(/\/book\/fare$/);
  await expect(page.getByText('Outbound', { exact: true })).toBeVisible();
  await expect(page.getByText('Return', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Select Economy Light' }).click();

  await expect(page).toHaveURL(/\/book\/extras$/);
  const base = await priceLines(page);
  expect(base.bags).toBe(0);
  expect(base.taxes).toBe(2150 * 2 * 2); // per passenger per segment

  const addP2 = page.getByRole('button', { name: 'Add a bag for Passenger 2' });
  await addP2.click();
  await addP2.click();
  await expect(addP2).toBeDisabled(); // max 2 extra bags
  await page.getByRole('button', { name: 'Remove a bag for Passenger 2' }).click();

  const after = await priceLines(page);
  expect(after.bags).toBe(1 * 3200 * 2); // 1 bag × €32 × 2 flights
  expect(after.total).toBe(base.total + 6400);
  expect(after.total).toBe(after.fare + after.taxes + after.bags);

  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  expect((await priceLines(page)).total).toBe(after.total);
  await page.getByRole('button', { name: 'Complete demo booking' }).click();
  await expect(page.getByTestId('booking-reference')).toHaveText(/^[A-Z2-9]{6}$/);
  expect((await priceLines(page)).total).toBe(after.total);
});

test('search validation blocks identical airports and inconsistent return dates', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('From', { exact: true }).selectOption('ATH');
  await page.getByLabel('To', { exact: true }).selectOption('ATH');
  await page.getByRole('button', { name: 'Search flights' }).click();
  await expect(page.getByRole('alert')).toContainText('Destination must be different from the departure airport.');
  await expect(page.getByLabel('To', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/$/);

  await page.getByLabel('To', { exact: true }).selectOption('LIS');
  await page.getByRole('radio', { name: 'Return' }).check();
  await page.getByLabel('Departure', { exact: true }).fill(isoDaysFromToday(20));
  await page.locator('#returnDate').fill(isoDaysFromToday(10));
  await page.getByRole('button', { name: 'Search flights' }).click();
  await expect(page.getByRole('alert')).toContainText('Return date must be at least one day after departure.');
  await expect(page).toHaveURL(/\/$/);

  await page.locator('#returnDate').fill(isoDaysFromToday(25));
  await page.getByRole('button', { name: 'Search flights' }).click();
  await expect(page).toHaveURL(/\/book\/flights\/outbound$/);
});

test('repeated confirmation clicks create exactly one booking', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search flights' }).click();
  await selectFirstFlight(page);
  await page.getByRole('button', { name: 'Select Economy Flex' }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();

  await page.getByRole('button', { name: 'Complete demo booking' }).dblclick();
  await expect(page).toHaveURL(/\/book\/confirmation$/);
  const reference = (await page.getByTestId('booking-reference').textContent())!.trim();

  const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('aeropulse.booking.v1') ?? 'null'));
  expect(stored.confirmation.reference).toBe(reference);

  // Deep-linking to checkout again redirects to the existing confirmation.
  await page.goto('/book/checkout');
  await expect(page).toHaveURL(/\/book\/confirmation$/);
  await expect(page.getByTestId('booking-reference')).toHaveText(reference);
});

test('navigating back and forth never double-charges', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search flights' }).click();
  await selectFirstFlight(page);
  await page.getByRole('button', { name: 'Select Economy Standard' }).click();
  await page.getByRole('button', { name: 'Add a bag for Passenger 1' }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  const total = (await priceLines(page)).total;

  await page.goBack();
  await expect(page).toHaveURL(/\/book\/extras$/);
  await expect(page.getByRole('group', { name: 'Extra checked bags for Passenger 1' })).toContainText('1');
  await page.goBack();
  await expect(page).toHaveURL(/\/book\/fare$/);
  await page.getByRole('button', { name: /^Selected? Economy Standard$/ }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  expect((await priceLines(page)).total).toBe(total);

  await page.goBack();
  await page.goForward();
  expect((await priceLines(page)).total).toBe(total);
});

test('deep links to later steps redirect to the search', async ({ page }) => {
  await page.goto('/book/checkout');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Search flights' })).toBeVisible();
});

test('analytics and about pages explain the project honestly', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Analytics' }).click();
  await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible();
  // The inspector only claims what the browser can verify: GA4 and BigQuery are not connected yet.
  const pipeline = page.getByRole('list', { name: 'Tracking pipeline status' });
  await expect(pipeline.getByRole('listitem').filter({ hasText: 'Received by GA4' })).toContainText('Not verified');
  await expect(pipeline.getByRole('listitem').filter({ hasText: 'Exported to BigQuery' })).toContainText('Not connected');

  await page.getByRole('link', { name: 'About this project' }).first().click();
  await expect(page.getByRole('heading', { name: 'About this project', level: 1 })).toBeVisible();
  await expect(page.getByText(/not\s+affiliated with, endorsed by or modelled on any real airline/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
