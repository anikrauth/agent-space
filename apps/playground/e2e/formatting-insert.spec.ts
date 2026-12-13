import { MOD, selectAll, typeText } from "./helpers/doc";
import { bothSee, openPair, tool } from "./helpers/pair";
import { expect, test } from "./fixtures/test";

const LINK_URL = "https://example.com/docs";
const IMAGE_URL = "http://localhost:3100/pixel.png";

test("horizontal rule button inserts an hr", async ({ open }) => {
  const pair = await openPair(open, "ins-hr");
  await typeText(pair.ana, "above");

  await tool(pair.ana, "Horizontal rule").click();

  await bothSee(pair, (root) => root.locator("hr"));
});

test("table button inserts a 3 by 3 table", async ({ open }) => {
  const pair = await openPair(open, "ins-table");
  await typeText(pair.ana, "above");

  await tool(pair.ana, "Table").click();

  for (const page of [pair.ana, pair.ben]) {
    const rows = page.locator(".as-content table.as-table tr");
    await expect(rows).toHaveCount(3);
    await expect(rows.first().locator("th, td")).toHaveCount(3);
    await expect(
      page.locator(".as-content table.as-table td, .as-content table.as-table th"),
    ).toHaveCount(9);
  }
});

test("image popover creates an img after taking focus", async ({ open }) => {
  const pair = await openPair(open, "ins-image");
  await typeText(pair.ana, "before");

  await tool(pair.ana, "Image").click();
  const input = pair.ana.getByRole("dialog", { name: "Image URL" }).getByRole("textbox");
  await expect(input).toBeFocused();
  await input.fill(IMAGE_URL);
  await input.press("Enter");

  await bothSee(pair, (root) => root.locator(`img[src="${IMAGE_URL}"]`));
});

test("link popover wraps the selection in an anchor after taking focus", async ({ open }) => {
  const pair = await openPair(open, "ins-link");
  await typeText(pair.ana, "click me");
  await selectAll(pair.ana);

  await tool(pair.ana, "Link").click();
  const input = pair.ana.getByRole("dialog", { name: "Link URL" }).getByRole("textbox");
  await expect(input).toBeFocused();
  await input.fill(LINK_URL);
  await input.press("Enter");

  await bothSee(pair, (root) => root.locator(`a[href="${LINK_URL}"]`), "click me");
});

test("mod+k opens the link popover", async ({ open }) => {
  const pair = await openPair(open, "ins-link-key");
  await typeText(pair.ana, "shortcut");
  await selectAll(pair.ana);

  await pair.ana.keyboard.press(`${MOD}+k`);
  const input = pair.ana.getByRole("dialog", { name: "Link URL" }).getByRole("textbox");
  await input.fill(LINK_URL);
  await input.press("Enter");

  await bothSee(pair, (root) => root.locator(`a[href="${LINK_URL}"]`), "shortcut");
});
