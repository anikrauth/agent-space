import fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createYDoc, editDoc, isBlockId, readDoc } from "../src";
import { rawIds } from "./helpers/raw-ids";
import { $applyOp, type Op } from "./helpers/ops";

const n = fc.nat(1000);
const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    kind: fc.constant("insert" as const),
    target: n,
    text: fc.string({ maxLength: 12 }),
  }),
  fc.record({ kind: fc.constant("split" as const), target: n, offset: n }),
  fc.record({ kind: fc.constant("merge" as const), target: n }),
  fc.record({ kind: fc.constant("duplicate" as const), target: n, before: fc.boolean() }),
  fc.record({ kind: fc.constant("delete" as const), target: n }),
);

const peerOps = fc.array(opArb, { minLength: 1, maxLength: 15 });

function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let state = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

describe("convergence", () => {
  it("three peers converge with unique ids", async () => {
    await fc.assert(
      fc.asyncProperty(fc.tuple(peerOps, peerOps, peerOps), fc.nat(), async (scripts, seed) => {
        const first = await createYDoc();
        const peers = [first, new Y.Doc(), new Y.Doc()];
        for (const peer of peers.slice(1)) Y.applyUpdate(peer, Y.encodeStateAsUpdate(first));

        const sent: { from: number; update: Uint8Array }[] = [];
        peers.forEach((peer, from) => {
          peer.on("update", (update: Uint8Array, origin: unknown) => {
            if (origin !== "remote") sent.push({ from, update });
          });
        });
        for (const [index, ops] of scripts.entries()) {
          for (const op of ops) await editDoc(peers[index] as Y.Doc, () => $applyOp(op));
        }

        for (const { from, update } of shuffle(sent, seed)) {
          peers.forEach((peer, to) => {
            if (to !== from) Y.applyUpdate(peer, update, "remote");
          });
        }

        const states = await Promise.all(peers.map((peer) => readDoc(peer)));
        expect(states[1]).toEqual(states[0]);
        expect(states[2]).toEqual(states[0]);
        for (const peer of peers) {
          const ids = await rawIds(peer);
          expect(ids.length).toBeGreaterThan(0);
          expect(ids.every((id) => isBlockId(id))).toBe(true);
          expect(new Set(ids).size).toBe(ids.length);
        }
      }),
      { numRuns: 100 },
    );
  }, 180_000);
});
