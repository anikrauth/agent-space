import { content, newDocId, status, typeText, waitConnected, waitEditable } from "./helpers/doc";
import { createSyncServer } from "./fixtures/sync-server";
import { expect, pageErrors, test } from "./fixtures/test";

const SLOTS: Record<string, number> = { chromium: 0, firefox: 1, webkit: 2 };

test("viewer cannot edit but follows live edits", async ({ open }) => {
  const docId = newDocId("viewer");
  const ana = await open({ docId, user: "ana" });
  await waitEditable(ana);
  await typeText(ana, "Seed");
  const viv = await open({ docId, user: "viv" });
  await waitConnected(viv);
  await expect(content(viv)).toContainText("Seed");

  await expect(content(viv)).toHaveAttribute("contenteditable", "false");
  await expect(viv.getByRole("toolbar")).toHaveCount(0);
  await content(viv).click();
  await viv.keyboard.type("intruder");
  await expect(content(viv)).not.toContainText("intruder");

  await typeText(ana, " live");
  await expect(content(viv)).toContainText("Seed live");
  await expect(content(ana)).not.toContainText("intruder");
});

test("unknown user is rejected with 4401", async ({ open }) => {
  const page = await open({ docId: newDocId("nobody"), user: "nobody" });

  await expect(status(page)).toHaveAttribute("data-state", "rejected");
  await expect(status(page)).toContainText("4401");
  await expect(content(page)).toHaveAttribute("contenteditable", "false");
  await expect(page.getByRole("toolbar")).toHaveCount(0);
});

test("page survives a sync server outage and recovers", async ({ open }, testInfo) => {
  const server = createSyncServer(SLOTS[testInfo.project.name] ?? 0);
  try {
    await server.start();
    const docId = newDocId("outage");
    const page = await open({
      docId,
      user: "ana",
      query: `&sync=${encodeURIComponent(server.url)}`,
    });
    await waitEditable(page);
    await typeText(page, "survives");
    await expect(content(page)).toContainText("survives");

    await server.stop();
    await expect(status(page)).toHaveAttribute("data-state", "disconnected", { timeout: 15_000 });

    await server.start();
    await expect(status(page)).toHaveAttribute("data-state", "connected", { timeout: 30_000 });
    await expect(content(page)).toContainText("survives");
    expect(pageErrors(page)).toEqual([]);
  } finally {
    await server.dispose();
  }
});
