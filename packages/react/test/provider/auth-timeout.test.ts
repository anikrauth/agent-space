import { createServer, memoryAdapter } from "@agentspace/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { WebsocketProvider } from "y-websocket";
import { createProviderFactory } from "../../src/provider/provider-factory";
import type { ConnectionStatus } from "../../src/provider/status";
import { until } from "../helpers/client";

let calls = 0;
const server = createServer({
  persistence: memoryAdapter(),
  authTimeoutMs: 100,
  authenticate: async () => {
    calls++;
    if (calls === 1) await new Promise((resolve) => setTimeout(resolve, 400));
    return { id: "u1", name: "Ed One", role: "editor" };
  },
});
let url = "";

beforeAll(async () => {
  const { port } = await server.listen();
  url = `ws://127.0.0.1:${port}`;
});

afterAll(() => server.close());

describe("auth timeout", () => {
  it("treats a 4408 close as disconnected and reconnects", async () => {
    const statuses: ConnectionStatus[] = [];
    const closes: number[] = [];
    const factory = createProviderFactory({
      serverUrl: url,
      token: "slow",
      getToken: () => Promise.resolve("ed1"),
      onStatus: (status) => statuses.push(status),
    });
    const provider = factory("doc-timeout", new Map()) as unknown as WebsocketProvider;
    provider.on("connection-close", (event) => event && closes.push(event.code));
    provider.connect();
    try {
      await until(() => statuses.some((s) => s.state === "connected"), 5000);
      expect(closes[0]).toBe(4408);
      expect(statuses.some((s) => s.state === "rejected")).toBe(false);
      expect(statuses.map((s) => s.state)).toContain("disconnected");
    } finally {
      provider.destroy();
    }
  });
});
