import {
  blockIds,
  content,
  newDocId,
  newParagraph,
  typeText,
  waitEditable,
  MOD,
} from "./helpers/doc";
import { copySelection, pasteHtml, pasteStored } from "./helpers/clipboard";
import { expect, test } from "./fixtures/test";

test("pasted html becomes an h2 and a two item list", async ({ open }) => {
  const page = await open({ docId: newDocId("paste-html"), user: "ana" });
  await waitEditable(page);
  await content(page).click();

  await pasteHtml(page, "<h2>T</h2><ul><li>a</li><li>b</li></ul>");

  await expect(content(page).locator("h2")).toHaveText("T");
  await expect(content(page).locator("ul > li")).toHaveText(["a", "b"]);
});

test("copy and paste keeps block ids unique and stable", async ({ open }) => {
  const page = await open({ docId: newDocId("paste-ids"), user: "ana" });
  await waitEditable(page);
  await typeText(page, "one");
  await newParagraph(page, "two");
  await newParagraph(page, "three");
  await expect.poll(async () => (await blockIds(page)).length).toBe(3);
  const original = await blockIds(page);

  await page.keyboard.press(`${MOD}+Home`);
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+End");
  await copySelection(page);
  await page.keyboard.press(`${MOD}+End`);
  await page.keyboard.press("Enter");
  await pasteStored(page);

  await expect.poll(async () => (await blockIds(page)).length).toBeGreaterThan(original.length);
  const after = await blockIds(page);
  expect(new Set(after).size).toBe(after.length);
  expect(after.slice(0, original.length)).toEqual(original);
});
