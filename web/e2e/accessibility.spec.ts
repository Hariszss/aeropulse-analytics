import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { selectFirstFlight } from './helpers';

/** Accessible-name approximation of the focused element (aria-label, label or text). */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return '';
    const input = el as HTMLInputElement;
    return (el.getAttribute('aria-label') ?? input.labels?.[0]?.textContent ?? el.textContent ?? '').trim();
  });
}

/** Presses Tab until the focused element's name matches, failing if it is not reachable. */
async function tabTo(page: Page, name: RegExp, maxTabs = 60) {
  for (let i = 0; i < maxTabs; i++) {
    await page.keyboard.press('Tab');
    if (name.test(await focusedName(page))) {
      await expectVisibleFocus(page);
      return;
    }
  }
  throw new Error(`Not reachable with Tab: ${name}`);
}

/** The focused element (or, for visually hidden radios, its styled sibling) shows an outline. */
async function expectVisibleFocus(page: Page) {
  const outline = await page.evaluate(() => {
    let el = document.activeElement as HTMLElement;
    if (el instanceof HTMLInputElement && el.type === 'radio' && el.nextElementSibling) el = el.nextElementSibling as HTMLElement;
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline.style, 'focused element needs a visible outline').not.toBe('none');
  expect(outline.width).toBeGreaterThan(0);
}

async function expectHeadingFocused(page: Page, heading: string) {
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeFocused();
}

test.describe('keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'Keyboard navigation is checked on desktop');

  test('a complete booking is possible with the keyboard only', async ({ page }) => {
    await page.goto('/');

    // Skip link is the first focus stop and moves focus to the main content.
    await page.keyboard.press('Tab');
    expect(await focusedName(page)).toBe('Skip to main content');
    await expectVisibleFocus(page);
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();

    // Trip type radios work with arrow keys.
    await tabTo(page, /^One way$/);
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Return' })).toBeChecked();
    await expect(page.locator('#returnDate')).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('radio', { name: 'One way' })).toBeChecked();

    await tabTo(page, /^Search flights$/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/book\/flights\/outbound$/);
    await expectHeadingFocused(page, 'Choose your outbound flight');
    await expect(page.getByTestId('flight-card').first()).toBeVisible();

    await tabTo(page, /^Select flight/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/book\/fare$/);
    await expectHeadingFocused(page, 'Choose your fare');

    await tabTo(page, /^Select Economy Standard$/);
    await page.keyboard.press('Space');
    await expect(page).toHaveURL(/\/book\/extras$/);
    await expectHeadingFocused(page, 'Add checked baggage');

    await tabTo(page, /^Add a bag for Passenger 1$/);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('group', { name: 'Extra checked bags for Passenger 1' })).toContainText('1');

    await tabTo(page, /^Continue to checkout$/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/book\/checkout$/);
    await expectHeadingFocused(page, 'Review and complete your demo booking');

    await tabTo(page, /^Complete demo booking$/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/book\/confirmation$/);
    await expectHeadingFocused(page, 'Your demo booking is confirmed');
    await expect(page.getByTestId('booking-reference')).toHaveText(/^[A-Z2-9]{6}$/);

    await tabTo(page, /^Start a new booking$/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/$/);
  });

  test('validation errors are announced and linked to the fields', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('To', { exact: true }).selectOption('AMS');
    await tabTo(page, /^Search flights$/);
    await page.keyboard.press('Enter');
    const summary = page.getByRole('alert');
    await expect(summary).toBeFocused();
    await expect(page.getByLabel('To', { exact: true })).toHaveAttribute('aria-describedby', 'destination-error');
  });
});

/** Automated WCAG 2.1 A/AA scan (axe-core) of every page in the journey. */
test('axe-core finds no WCAG A/AA violations on any page', async ({ page }) => {
  const results: { page: string; violations: string[] }[] = [];
  const scan = async (label: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    results.push({ page: label, violations: violations.map((v) => `${v.impact}: ${v.id} (${v.nodes.length}) ${v.help}`) });
  };

  await page.goto('/');
  await scan('search');
  await page.getByLabel('To', { exact: true }).selectOption('AMS');
  await page.getByRole('button', { name: 'Search flights' }).click();
  await scan('search with errors');
  await page.getByLabel('To', { exact: true }).selectOption('ATH');
  await page.getByRole('radio', { name: 'Return' }).check();
  await page.getByRole('button', { name: 'Search flights' }).click();
  await expect(page.getByTestId('flight-card').first()).toBeVisible();
  await scan('results');
  await selectFirstFlight(page);
  await expect(page.getByTestId('flight-card').first()).toBeVisible();
  await selectFirstFlight(page);
  await scan('fare');
  await page.getByRole('button', { name: 'Select Economy Flex' }).click();
  await page.getByRole('button', { name: 'Add a bag for Passenger 1' }).click();
  await scan('extras');
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await scan('checkout');
  await page.getByRole('button', { name: 'Complete demo booking' }).click();
  await expect(page.getByTestId('booking-reference')).toBeVisible();
  await scan('confirmation');
  await page.goto('/analytics');
  await scan('analytics');
  await page.goto('/about');
  await scan('about');

  const failing = results.filter((r) => r.violations.length > 0);
  expect(failing, JSON.stringify(failing, null, 2)).toEqual([]);
});
