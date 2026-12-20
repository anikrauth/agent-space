import { content, focusEnd, MOD, newDocId, typeText, waitEditable } from "./helpers/doc";
import { tool } from "./helpers/pair";
import { expect, test, type OpenDoc } from "./fixtures/test";

async function openBoth(open: OpenDoc) {
  const docId = newDocId("undo");
  const ana = await open({ docId, user: "ana" });
  const ben = await open({ docId, user: "ben" });
  await Promise.all([waitEditable(ana), waitEditable(ben)]);
  return { ana, ben };
}

async function typedPair(open: OpenDoc, seed: boolean) {
  const { ana, ben } = await openBoth(open);
  if (seed) {
    await typeText(ben, "base ");
    await expect(content(ana)).toContainText("base");
  }
  await typeText(ana, "A1");
  await expect(content(ben)).toContainText("A1");
  await typeText(ben, "B1");
  const typed = seed ? "base A1B1" : "A1B1";
  await expect(content(ana)).toHaveText(typed);
  await expect(content(ben)).toHaveText(typed);
  return { ana, ben };
}

test("undo removes Ana's text on both pages", async ({ open }) => {
  const { ana, ben } = await typedPair(open, false);

  await ana.keyboard.press(`${MOD}+z`);

  await expect(content(ana)).not.toContainText("A1");
  await expect(content(ben)).not.toContainText("A1");
});

test("undo keeps the collaborator's text (Ana created the text node)", async ({ open }) => {
  const { ana, ben } = await typedPair(open, false);

  await ana.keyboard.press(`${MOD}+z`);

  await expect(content(ana)).toHaveText("B1", { timeout: 3_000 });
  await expect(content(ben)).toHaveText("B1", { timeout: 3_000 });

  await typeText(ben, "C2");
  await expect(content(ben)).toHaveText("B1C2");
  await expect(content(ana)).toHaveText("B1C2");
});

test("undo keeps the collaborator's text (Ben created the text node)", async ({ open }) => {
  const { ana, ben } = await typedPair(open, true);

  await ana.keyboard.press(`${MOD}+z`);

  for (const page of [ana, ben]) {
    await expect(content(page)).toContainText("base");
    await expect(content(page)).toContainText("B1");
    await expect(content(page)).not.toContainText("A1");
  }
});

test("undo of Ana's bold on Ben's text un-bolds it and keeps the text", async ({ open }) => {
  const { ana, ben } = await openBoth(open);
  await typeText(ben, "plain words");
  await expect(content(ana)).toHaveText("plain words");
  await typeText(ana, "");
  for (let i = 0; i < "words".length; i++) await ana.keyboard.press("Shift+ArrowLeft");

  await tool(ana, "Bold").click();
  for (const page of [ana, ben]) {
    await expect(content(page).locator(".as-text-bold")).toHaveText("words");
  }

  await ana.keyboard.press(`${MOD}+z`);

  for (const page of [ana, ben]) {
    await expect(content(page).locator(".as-text-bold")).toHaveCount(0);
    await expect(content(page)).toHaveText("plain words");
  }
});

test("undo of Ana's new paragraph keeps Ben's text (Ana created the block)", async ({ open }) => {
  const { ana, ben } = await openBoth(open);
  const second = (page: typeof ana) => content(page).locator(":scope > *").nth(1);
  await focusEnd(ana);
  await ana.keyboard.press("Enter");
  await expect(content(ben).locator(":scope > *")).toHaveCount(2);
  await typeText(ben, "B1");
  await expect(second(ana)).toHaveText("B1");

  await ana.keyboard.press(`${MOD}+z`);

  for (const page of [ana, ben]) {
    await expect(content(page).locator(":scope > *")).toHaveCount(2);
    await expect(second(page)).toHaveText("B1");
  }
});
