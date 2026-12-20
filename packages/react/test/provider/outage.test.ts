import { afterEach, describe, expect, it } from "vitest";
import type { WebsocketProvider } from "y-websocket";
import { createProviderFactory } from "../../src/provider/provider-factory";
import type { ConnectionStatus } from "../../src/provider/status";
import { startTestServer } from "../helpers/server";

const providers: { destroy(): void }[] = [];

afterEach(() => {
  for (const provider of providers.splice(0)) provider.destroy();
});

const waitFor = async (check: () => boolean, ms = 3000) => {
  const deadline = Date.now() + ms;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("waitFor timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

describe("outage", () => {
  it("stays disconnected while the server is down", async () => {
    const own = await startTestServer();
    const port = Number(new URL(own.url).port);
    const statuses: ConnectionStatus[] = [];
    const factory = createProviderFactory({
      serverUrl: own.url,
      token: "ed1",
      getToken: () => Promise.resolve("ed1"),
      onStatus: (status) => statuses.push(status),
    });
    const provider = factory("doc-outage", new Map()) as unknown as WebsocketProvider;
    providers.push(provider);
    provider.connect();
    await waitFor(() => statuses.some((s) => s.state === "connected"));
    const connectedAt = statuses.length;

    await own.close();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(statuses.slice(connectedAt)).toEqual([{ state: "disconnected" }]);

    const restarted = await startTestServer({ port });
    try {
      await waitFor(() => statuses.at(-1)?.state === "connected", 10000);
      expect(statuses.slice(connectedAt)[0]).toEqual({ state: "disconnected" });
    } finally {
      await restarted.close();
    }
  }, 20000);
});
