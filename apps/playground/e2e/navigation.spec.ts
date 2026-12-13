import { content, newDocId, typeText, waitEditable } from "./helpers/doc";
import { expect, test } from "./fixtures/test";

test("client-side navigation swaps documents without leaking content", async ({ open }) => {
  const alphaId = newDocId("alpha");
  const page = await open({ docId: alphaId, user: "ana" });
  await waitEditable(page);
  await typeText(page, "alpha");
  await expect(content(page)).toContainText("alpha");
  await page.evaluate(() => Object.assign(window, { navMarker: true }));

  await page.getByRole("link", { name: "Agentspace playground" }).click();
  await page.getByRole("link", { name: "New doc" }).click();
  await page.waitForURL(/\/doc\/(?!e2e-)/);
  await waitEditable(page);
  await typeText(page, "beta");

  await expect(content(page)).toContainText("beta");
  await expect(content(page)).not.toContainText("alpha");

  await page.goBack();
  await page.goBack();
  await page.waitForURL(new RegExp(`/doc/${alphaId}`));
  await waitEditable(page);

  await expect(content(page)).toContainText("alpha");
  await expect(content(page)).not.toContainText("beta");
  expect(await page.evaluate(() => "navMarker" in window)).toBe(true);
});
