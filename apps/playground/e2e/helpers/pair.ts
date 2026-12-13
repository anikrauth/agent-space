import { expect, type Locator, type Page } from "@playwright/test";
import type { OpenDoc } from "../fixtures/test";
import { content, newDocId, waitEditable } from "./doc";

export type Pair = { ana: Page; ben: Page };

export async function openPair(open: OpenDoc, name: string): Promise<Pair> {
  const docId = newDocId(name);
  const ana = await open({ docId, user: "ana" });
  const ben = await open({ docId, user: "ben" });
  await Promise.all([waitEditable(ana), waitEditable(ben)]);
  return { ana, ben };
}

export async function bothSee(
  pair: Pair,
  pick: (root: Locator) => Locator,
  text?: string | string[],
) {
  for (const page of [pair.ana, pair.ben]) {
    const target = pick(content(page));
    if (text === undefined) await expect(target.first()).toBeAttached();
    else await expect(target).toHaveText(text);
  }
}

export const tool = (page: Page, name: string) =>
  page.getByRole("toolbar").getByRole("button", { name, exact: true });

export async function chooseBlock(page: Page, label: string) {
  await page.getByRole("button", { name: /^Block type/ }).click();
  await page.getByRole("option", { name: label }).click();
}
