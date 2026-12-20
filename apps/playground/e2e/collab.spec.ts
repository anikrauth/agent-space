import { content, newDocId, typeText, waitEditable } from "./helpers/doc";
import { expect, test } from "./fixtures/test";

test("ben sees ana's typing, cursor and presence", async ({ open }) => {
  const docId = newDocId("collab");
  const ana = await open({ docId, user: "ana" });
  const ben = await open({ docId, user: "ben" });
  await Promise.all([waitEditable(ana), waitEditable(ben)]);

  await typeText(ana, "Hello from Ana");

  await expect(content(ben)).toContainText("Hello from Ana", { timeout: 3_000 });
  await expect(ben.locator(".as-cursor-name", { hasText: "Ana" })).toBeVisible();
  const presence = ben.locator(".doc-bar").getByRole("list", { name: "Collaborators" });
  await expect(presence.locator("li[title='Ana']")).toHaveCount(1);
});

test("an editor sees one collaborator list", async ({ open }) => {
  const docId = newDocId("presence");
  const ana = await open({ docId, user: "ana" });
  await waitEditable(ana);
  await expect(ana.getByRole("list", { name: "Collaborators" })).toHaveCount(1);
});

test("content persists across a reload", async ({ open }) => {
  const docId = newDocId("persist");
  const ana = await open({ docId, user: "ana" });
  await waitEditable(ana);
  await typeText(ana, "Still here after reload");
  await expect(content(ana)).toContainText("Still here after reload");

  await ana.reload();
  await waitEditable(ana);

  await expect(content(ana)).toContainText("Still here after reload");
});
