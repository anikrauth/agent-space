import { editDoc, isBlockId, readDoc } from "@agentspace/core";
import { afterEach, describe, expect, it } from "vitest";
import { rawIds } from "../../../core/test/helpers/raw-ids";
import { $applyOp, type Op } from "../../../core/test/helpers/ops";
import { memoryAdapter } from "../../src/persistence/memory";
import type { AgentspaceServer } from "../../src/types";
import { appendText } from "../helpers/edits";
import { connect, disconnectAll, startServer, until } from "../helpers/client";

let current: AgentspaceServer | null = null;

afterEach(async () => {
  disconnectAll();
  await current?.close();
  current = null;
});

function prng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function randomOp(rand: () => number): Op {
  const target = Math.floor(rand() * 1000);
  const pick = Math.floor(rand() * 5);
  if (pick === 0) return { kind: "insert", target, text: `t${Math.floor(rand() * 1e6)}` };
  if (pick === 1) return { kind: "split", target, offset: Math.floor(rand() * 1000) };
  if (pick === 2) return { kind: "merge", target };
  if (pick === 3) return { kind: "duplicate", target, before: rand() < 0.5 };
  return { kind: "delete", target };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("multi-client", () => {
  it("three clients with interleaved edits converge", async () => {
    const seed = Number(process.env.SEED ?? Date.now() % 1e9);
    const rand = prng(seed);
    const started = await startServer(memoryAdapter());
    current = started.server;
    const a = await connect(started.port, "doc1", "ed1");
    await editDoc(a.ydoc, appendText("seed"));
    const b = await connect(started.port, "doc1", "ed2");
    const c = await connect(started.port, "doc1", "ed1");
    const peers = [a, b, c];
    let lastUpdate = Date.now();
    for (const peer of peers) peer.ydoc.on("update", () => (lastUpdate = Date.now()));

    await Promise.all(
      peers.map(async (peer) => {
        for (let i = 0; i < 20; i++) {
          await sleep(Math.floor(rand() * 21));
          await editDoc(peer.ydoc, () => $applyOp(randomOp(rand)));
        }
      }),
    );

    await until(() => Date.now() - lastUpdate >= 300, 5000);
    const states = await Promise.all(peers.map((peer) => readDoc(peer.ydoc)));
    expect(states[1], `seed ${seed}`).toEqual(states[0]);
    expect(states[2], `seed ${seed}`).toEqual(states[0]);
    for (const peer of peers) {
      const ids = await rawIds(peer.ydoc);
      expect(ids.length).toBeGreaterThan(0);
      expect(ids.every((id) => isBlockId(id)), `seed ${seed}`).toBe(true);
      expect(new Set(ids).size, `seed ${seed}`).toBe(ids.length);
    }

    const late = await connect(started.port, "doc1", "ed2");
    expect(await readDoc(late.ydoc), `seed ${seed}`).toEqual(states[0]);
  }, 30_000);
});
