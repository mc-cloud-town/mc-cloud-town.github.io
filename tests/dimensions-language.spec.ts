import { expect, test, type Page } from '@playwright/test';

/**
 * The language's code names a folder of static-data (`static-data/<code>/…`), which has `zh`, `zh_TW`, `zh_CN`
 * and `en` and no other. Whatever says which language the reader wants, only one of those may come out.
 */
const DATA = /static-data\/([^/]+)\/partner(?:Teams|LongTerm|Creators)\.json/;

/** Open the partner page and say which folders its three lists were asked from. */
const foldersAsked = async (page: Page, query = '') => {
  const asked: string[] = [];
  await page.route(DATA, (r) => {
    asked.push(DATA.exec(r.request().url())![1]);
    return r.fulfill({ json: [] });
  });
  await page.goto(`/partner/${query}`);
  await expect.poll(() => asked.length).toBeGreaterThanOrEqual(3);
  // the lists are asked for once with the served default, and again once the reader's language is known
  await page.waitForLoadState('networkidle');
  return [...new Set(asked)];
};

const stored = (page: Page) =>
  page.evaluate(() => localStorage.getItem('i18nextLng'));

test.describe('the folder of static-data that is asked', () => {
  test('a first visit asks the served default, not the page’s language tag', async ({
    page,
  }) => {
    expect(await foldersAsked(page)).toEqual(['zh']);
    expect(await stored(page)).toBe('zh');
  });

  for (const [code, folder] of [
    ['zh-Hant', 'zh_TW'],
    ['zh-Hans', 'zh_CN'],
    ['zh-CN', 'zh_CN'],
    ['en-US', 'en'],
    ['fr', 'zh'],
  ] as const) {
    test(`a stored ${code} is read as ${folder}`, async ({ page }) => {
      // once: the script runs again in every frame of the same origin, and would put the old value back
      await page.addInitScript((value) => {
        if (window !== window.top) return;
        localStorage.setItem('i18nextLng', value);
      }, code);
      expect((await foldersAsked(page)).at(-1)).toBe(folder);
      expect(await stored(page)).toBe(folder);
    });

    test(`?lang=${code} is read as ${folder}`, async ({ page }) => {
      expect((await foldersAsked(page, `?lang=${code}`)).at(-1)).toBe(folder);
      expect(await stored(page)).toBe(folder);
    });
  }
});
