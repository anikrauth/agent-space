// Ana's undo deletes the text-node marker she created, orphaning Ben's characters typed after it; closest upstream report (not identical): https://github.com/meta/lexical/issues/6614
import { content, MOD, newDocId, typeText, waitEditable } from "./helpers/doc";
import { expect, test, type OpenDoc } from "./fixtures/test";

const KNOWN_BUG =
  "upstream @lexical/yjs: Ana's undo orphans Ben's text typed into the text node Ana created; no exact upstream issue found, closest https://github.com/meta/lexical/issues/6614";

async function typedPair(open: OpenDoc, seed: boolean) {
  const docId = newDocId("undo");
  const ana = await open({ docId, user: "ana" });
  const ben = await open({ docId, user: "ben" });
  await Promise.all([waitEditable(ana), waitEditable(ben)]);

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
  test.fail(true, KNOWN_BUG);

  await ana.keyboard.press(`${MOD}+z`);

  await expect(content(ana)).toHaveText("B1", { timeout: 3_000 });
  await expect(content(ben)).toHaveText("B1", { timeout: 3_000 });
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
