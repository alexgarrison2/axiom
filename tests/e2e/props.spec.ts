import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * The Props board, on its own page and in a matchup card. Nothing jumps: flipping
 * through the stats or pressing Like tonight leaves the table where it is.
 * Data-agnostic: skips when tonight has no props.
 */
const STATS = ['SOG', 'Goals', 'Points', 'Assists', 'PPP'];

/** Flips through every stat, with Like tonight off and on: the table must start equally far under the stat switch each time. */
async function expectStill(page: Page, board: Locator, widths: number[]) {
    for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const starts = await board.evaluate(async (el, stats) => {
            const top = (selector: string) => el.querySelector(selector)!.getBoundingClientRect().top;
            const caption = async (text: string, there = true) => {
                while (el.querySelector('caption')!.textContent!.includes(text) !== there) await new Promise(requestAnimationFrame);
            };
            const press = (selector: string, name: string) => [...el.querySelectorAll<HTMLElement>(selector)].find(b => b.textContent === name)!.click();
            const found: Record<string, number> = {};
            for (const like of [true, false]) {
                press('button[aria-pressed]', 'Like tonight');
                await caption("only those like tonight's", like);
                for (const stat of stats) {
                    press('[aria-label="Category"] [role=radio]', stat);
                    await caption(`${stat} props`);
                    found[like ? `${stat}, like tonight` : stat] = Math.round(top('tbody') - top('[aria-label="Category"]'));
                }
            }
            return found;
        }, STATS);
        expect(new Set(Object.values(starts)).size, `${width}px wide: ${JSON.stringify(starts)}`).toBe(1);
    }
}

/** Opens the card's Props tab; false when the game has none. */
async function openProps(card: Locator) {
    await card.getByRole('radio', { name: 'Props', exact: true }).click();
    const table = card.getByRole('table');
    await expect(table.or(card.getByText('No props for this game yet'))).toBeVisible();
    return (await table.count()) > 0;
}

test('the props table keeps its place on every stat, with Like tonight on or off', async ({ page, isMobile }) => {
    await page.goto('/props');
    const board = page.getByRole('main');
    await expect(board.locator('tbody tr').first()).toBeVisible();
    test.skip((await board.getByRole('button', { name: 'Like tonight', exact: true }).count()) === 0, 'no games tonight');
    await expectStill(page, board, isMobile ? [360, 393, 430, 600] : [768, 900, 1024, 1440]);
});

test("so does the table in a matchup card's Props tab", async ({ page, isMobile }) => {
    await page.goto('/');
    const card = page.locator('article[id]').filter({ has: page.locator('h2 button[aria-expanded]') }).first();
    test.skip((await card.count()) === 0, 'no game left to play tonight');
    const heading = card.locator('h2 button');
    // A press before the page has hydrated does nothing.
    await expect(async () => {
        if ((await heading.getAttribute('aria-expanded')) !== 'true') await heading.click();
        await expect(heading).toHaveAttribute('aria-expanded', 'true', { timeout: 500 });
    }).toPass();
    test.skip(!(await openProps(card)), 'no props for the first game');
    await expectStill(page, card, isMobile ? [360, 393, 430] : [768, 1100]);
});

test('and in the pane beside the rail', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the pane needs 1280px');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    const rail = page.getByRole('navigation', { name: /^Games,/ });
    await expect(rail.or(page.getByText(/^(No games|Schedule unavailable)$/))).toBeVisible();
    const pane = page.getByRole('region', { name: /game$/ });
    test.skip((await pane.getByRole('radio', { name: 'Props', exact: true }).count()) === 0, 'no game left to play tonight');
    test.skip(!(await openProps(pane)), 'no props for the first game');
    await expectStill(page, pane, [1280, 1440]);
});
