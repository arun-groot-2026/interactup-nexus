import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const missing = 'no-such-page/';
const paths = ['./', 'programmes/', 'partner/', missing];

/** Open a page, then scroll through it so parts that load on scroll run too. */
async function visit(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: 'load' });
  expect(response?.status(), `status of ${path}`).toBe(path === missing ? 404 : 200);
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((done) => setTimeout(done, 30));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForLoadState('networkidle');
}

for (const path of paths) {
  test.describe(path, () => {
    test('loads without console errors or failed requests', async ({ page, baseURL }) => {
      const problems: string[] = [];
      const pageUrl = new URL(path, baseURL).href;
      page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
      page.on('requestfailed', (request) => problems.push(`failed: ${request.url()} ${request.failure()?.errorText}`));
      page.on('response', (response) => {
        // The missing page itself has to answer 404. Nothing else may.
        if (response.status() >= 400 && !(path === missing && response.url() === pageUrl))
          problems.push(`${response.status()}: ${response.url()}`);
      });
      page.on('console', (message) => {
        const expected = path === missing && message.location().url === pageUrl;
        if (message.type() === 'error' && !expected) problems.push(`console: ${message.text()}`);
      });
      await visit(page, path);
      await expect(page.locator('h1')).toHaveCount(1);
      expect(problems).toEqual([]);
    });

    test('internal links resolve', async ({ page, request, baseURL }) => {
      await visit(page, path);
      const base = new URL(baseURL!);
      const hrefs = await page.locator('a[href]').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
      const internal = [...new Set(hrefs)].map((href) => new URL(href)).filter((url) => url.origin === base.origin);
      expect(internal.length).toBeGreaterThan(0);
      for (const url of internal) {
        expect.soft(url.pathname.startsWith(base.pathname), `${url} is under ${base.pathname}`).toBe(true);
        const id = decodeURIComponent(url.hash.slice(1));
        url.hash = '';
        const samePage = url.href === page.url().split('#')[0];
        if (!samePage) {
          const response = await request.get(url.href);
          expect.soft(response.status(), `status of ${url}`).toBe(200);
          if (id) expect.soft(await response.text(), `#${id} exists on ${url}`).toContain(`id="${id}"`);
        } else if (id) {
          expect.soft(await page.locator(`[id="${id}"]`).count(), `#${id} exists on ${url}`).toBe(1);
        }
      }
    });

    test('has no sideways scroll at 360px', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await visit(page, path);
      const { content, screen } = await page.evaluate(() => ({
        content: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        screen: document.documentElement.clientWidth,
      }));
      expect(content).toBeLessThanOrEqual(screen);
    });

    for (const width of [360, 1280]) {
      test(`has no serious accessibility issues at ${width}px`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.setViewportSize({ width, height: 800 });
        await visit(page, path);
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations
          .filter(({ impact }) => impact === 'serious' || impact === 'critical')
          .map(({ id, help, nodes }) => ({ id, help, targets: nodes.map((node) => node.target.join(' ')) }));
        expect(serious).toEqual([]);
      });
    }
  });
}
