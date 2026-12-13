import { blockIds, newDocId, waitConnected } from "./helpers/doc";
import { expect, test } from "./fixtures/test";

test("two clients opening a brand-new doc agree on a single block", async ({ open }) => {
  const docId = newDocId("bootstrap");
  const [ana, ben] = await Promise.all([
    open({ docId, user: "ana" }),
    open({ docId, user: "ben" }),
  ]);
  await Promise.all([waitConnected(ana), waitConnected(ben)]);

  await expect
    .poll(async () => {
      const [a, b] = await Promise.all([blockIds(ana), blockIds(ben)]);
      return a.length === 1 && a[0] === b[0] && b.length === 1;
    })
    .toBe(true);

  await ana.waitForTimeout(500);
  const [a, b] = await Promise.all([blockIds(ana), blockIds(ben)]);
  expect(a).toHaveLength(1);
  expect(b).toEqual(a);
});
