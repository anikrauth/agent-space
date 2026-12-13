import { expect, type Locator, type Page } from "@playwright/test";
import { setSelection } from "./selection";

export const MOD = "ControlOrMeta";

export const newDocId = (name: string) => `e2e-${name}-${Math.random().toString(36).slice(2, 8)}`;

export const content = (page: Page): Locator => page.locator(".as-content");

export const status = (page: Page): Locator => page.getByTestId("status");

export const blockIds = (page: Page) =>
  page.evaluate(() => window.__agentspace?.getBlockIds() ?? []);

export async function waitConnected(page: Page) {
  await expect(status(page)).toHaveAttribute("data-state", "connected");
  await page.waitForFunction(() => window.__agentspace !== undefined);
}

export async function waitEditable(page: Page) {
  await waitConnected(page);
  await expect(content(page)).toHaveAttribute("contenteditable", "true");
}

export async function focusEnd(page: Page) {
  await content(page).click();
  await setSelection(page, "end");
}

export async function typeText(page: Page, text: string) {
  await focusEnd(page);
  await page.keyboard.type(text);
}

export async function newParagraph(page: Page, text: string) {
  await page.keyboard.press("Enter");
  await page.keyboard.type(text);
}

export const selectAll = (page: Page) => page.keyboard.press(`${MOD}+a`);
