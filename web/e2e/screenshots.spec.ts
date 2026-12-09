import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { selectFirstFlight } from './helpers';

/** Captures representative screenshots for visual review. Run with `npm run screenshots`. */
const OUT_DIR = path.resolve(import.meta.dirname, '../../docs/screenshots/stage-2');

async function shot(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: path.join(OUT_DIR, `${name}.png`), fullPage: true });
}

async function returnJourney(page: Page, prefix: string) {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Return' }).check();
  await page.getByLabel('Passengers').selectOption('2');
  await shot(page, `${prefix}01-home-search`);
  await page.getByRole('button', { name: 'Search flights' }).click();
  await expect(page.getByTestId('flight-card').first()).toBeVisible();
  await shot(page, `${prefix}02-results-outbound`);
  await selectFirstFlight(page);
  await expect(page.getByTestId('flight-card').first()).toBeVisible();
  await selectFirstFlight(page);
  await expect(page.getByTestId('fare-grid')).toBeVisible();
  await shot(page, `${prefix}03-fare-selection`);
  await page.getByRole('button', { name: 'Select Economy Standard' }).click();
  await page.getByRole('button', { name: 'Add a bag for Passenger 2' }).click();
  await shot(page, `${prefix}04-extras`);
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await shot(page, `${prefix}05-checkout`);
  await page.getByRole('button', { name: 'Complete demo booking' }).click();
  await expect(page.getByTestId('booking-reference')).toBeVisible();
  await shot(page, `${prefix}06-confirmation`);
}

test('@screenshots desktop journey', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await returnJourney(page, 'desktop-');
  await page.goto('/');
  await page.getByLabel('To', { exact: true }).selectOption('AMS');
  await page.getByRole('button', { name: 'Search flights' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await shot(page, 'desktop-07-validation-error');
  await page.goto('/about');
  await shot(page, 'desktop-08-about');
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('@screenshots mobile journey', async ({ page }) => {
    await returnJourney(page, 'mobile-');
  });
});

const STAGE4_DIR = path.resolve(import.meta.dirname, '../../docs/screenshots/stage-4');

test('@screenshots stage-4 consent banner and event inspector', async ({ page, isMobile }) => {
  const save = (name: string, fullPage = true) =>
    page.screenshot({ path: path.join(STAGE4_DIR, `${isMobile ? 'mobile-' : ''}${name}.png`), fullPage });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Analytics consent' })).toBeVisible();
  await save('01-consent-banner', false);
  await page.getByRole('button', { name: 'Accept analytics' }).click();
  await returnJourneyQuiet(page);
  await page.getByRole('link', { name: 'See the tracking events this booking created' }).click();
  await page.locator('[data-event="purchase"]').getByText('Parameters (JSON)').click();
  await save('02-event-inspector', !isMobile);
});

async function returnJourneyQuiet(page: Page) {
  await page.getByRole('radio', { name: 'Return' }).check();
  await page.getByLabel('Passengers').selectOption('2');
  await page.getByRole('button', { name: 'Search flights' }).click();
  await selectFirstFlight(page);
  await expect(page.getByRole('heading', { name: 'Choose your return flight' })).toBeVisible();
  await selectFirstFlight(page);
  await page.getByRole('button', { name: 'Select Economy Standard' }).click();
  await page.getByRole('button', { name: 'Add a bag for Passenger 2' }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await page.getByRole('button', { name: 'Complete demo booking' }).click();
  await expect(page.getByTestId('booking-reference')).toBeVisible();
}
