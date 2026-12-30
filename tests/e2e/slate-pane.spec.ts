import { expect, test, type Page } from '@playwright/test';

/** The rail mounts in the browser after hydration: wait for it (or an empty slate) before counting rows. */
async function railItems(page: Page) {
    const rail = page.getByRole('navigation', { name: /^Games,/ });
    await expect(rail.or(page.getByText(/^(No games|Schedule unavailable)$/))).toBeVisible();
    return rail.locator('[data-rail-item]');
}

/** Wide desktop (≥1280px): a rail of every game, the selected game open in the pane beside it. */
test.describe('slate rail + pane', () => {
    test('selecting a game opens it in the pane, updates the hash, and the arrow keys move through games', async ({ page }) => {
        await page.goto('/');
        const items = await railItems(page);
        test.skip((await items.count()) < 2, 'needs two games on the slate');
        const pane = page.getByRole('region', { name: /game$/ });
        // Form, Matchup and Why are one Preview tab since 55b49b745.
        await expect(pane.getByRole('radio', { name: 'Preview' })).toBeVisible();

        await items.nth(1).click();
        await expect(items.nth(1)).toHaveAttribute('aria-current', 'true');
        await expect(page).toHaveURL(/#[a-z]{3}-[a-z]{3}$/);

        // Up then down, so a two-game slate (the skip threshold) exercises both keys.
        await items.nth(1).focus();
        await page.keyboard.press('ArrowUp');
        await expect(items.nth(0)).toHaveAttribute('aria-current', 'true');
        await page.keyboard.press('ArrowDown');
        await expect(items.nth(1)).toHaveAttribute('aria-current', 'true');
    });

    test('the pane keeps the chosen tab across games and never scrolls sideways', async ({ page }) => {
        await page.goto('/');
        const items = await railItems(page);
        test.skip((await items.count()) < 2, 'needs two games on the slate');
        const pane = page.getByRole('region', { name: /game$/ });
        await pane.getByRole('radio', { name: 'Odds' }).click();
        await items.nth(1).click();
        await expect(pane.getByRole('radio', { name: 'Odds' })).toBeChecked();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(1);
    });

    test("the Props tab is the Props board for this game alone", async ({ page }) => {
        await page.goto('/');
        const items = await railItems(page);
        test.skip((await items.count()) < 2, 'needs two games on the slate');
        const pane = page.getByRole('region', { name: /game$/ });
        await pane.getByRole('radio', { name: 'Props' }).click();
        const table = pane.getByRole('table');
        await expect(table.or(pane.getByText('No props for this game yet'))).toBeVisible();
        test.skip((await table.count()) === 0, 'no props for the first game');
        const teams = pane.getByRole('group', { name: 'Filters' }).filter({ visible: true }).getByRole('button', { name: /^[A-Z]{3}$/ });
        await expect(teams).toHaveCount(2);
        const all = await table.locator('tbody tr').count();
        await teams.first().click();
        expect(await table.locator('tbody tr').count()).toBeLessThan(all);

        // The stat picked stays for the next game, whose own two teams it then shows.
        const before = await teams.allInnerTexts();
        await pane.getByRole('radio', { name: 'Goals' }).click();
        await items.nth(1).click();
        await expect(pane.getByRole('radio', { name: 'Goals' })).toBeChecked();
        await expect.poll(() => teams.allInnerTexts()).not.toEqual(before);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
});
