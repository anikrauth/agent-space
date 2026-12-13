import { test as base, type BrowserContext, type Page } from "@playwright/test";

type OpenOptions = { docId: string; user: string; query?: string };

const errorLog = new WeakMap<Page, Error[]>();

export const pageErrors = (page: Page): Error[] => errorLog.get(page) ?? [];

export type OpenDoc = (options: OpenOptions) => Promise<Page>;

export const test = base.extend<{ open: OpenDoc }>({
  open: async ({ browser, baseURL }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async ({ docId, user, query = "" }) => {
      const context = await browser.newContext({ baseURL });
      contexts.push(context);
      const page = await context.newPage();
      const errors: Error[] = [];
      errorLog.set(page, errors);
      page.on("pageerror", (error) => errors.push(error));
      await page.goto(`/doc/${docId}?user=${user}${query}`);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
});

export { expect } from "@playwright/test";
