// Ben seeds the text node first: undoing a node Ana created would also delete Ben's text typed inside it.
import { content, MOD, newDocId, typeText, waitEditable } from "./helpers/doc";
import { expect, test } from "./fixtures/test";

test("undo reverts only the local user's edits", async ({ open }) => {
  const docId = newDocId("undo");
  const ana = await open({ docId, user: "ana" });
  const ben = await open({ docId, user: "ben" });
  await Promise.all([waitEditable(ana), waitEditable(ben)]);

  await typeText(ben, "base ");
  await expect(content(ana)).toContainText("base");
  await typeText(ana, "A1");
  await expect(content(ben)).toContainText("A1");
  await typeText(ben, "B1");
  await expect(content(ana)).toContainText("B1");

  await ana.keyboard.press(`${MOD}+z`);

  await expect(content(ana)).not.toContainText("A1");
  await expect(content(ben)).not.toContainText("A1");
  await expect(content(ana)).toContainText("B1");
  await expect(content(ben)).toContainText("B1");
});
