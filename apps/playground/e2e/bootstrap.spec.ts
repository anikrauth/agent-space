import { blockIds, newDocId, waitConnected } from "./helpers/doc";
import { consecutive } from "./helpers/poll";
import { expect, test } from "./fixtures/test";

test("two clients opening a brand-new doc agree on a single block", async ({ open }) => {
  const docId = newDocId("bootstrap");
  const [ana, ben] = await Promise.all([
    open({ docId, user: "ana" }),
    open({ docId, user: "ben" }),
  ]);
  await Promise.all([waitConnected(ana), waitConnected(ben)]);

  const agree = async () => {
    const [a, b] = await Promise.all([blockIds(ana), blockIds(ben)]);
    return a.length === 1 && b.length === 1 && a[0] === b[0];
  };
  await expect
    .poll(consecutive(agree), { intervals: [100], timeout: 15_000 })
    .toBeGreaterThanOrEqual(10);
});
