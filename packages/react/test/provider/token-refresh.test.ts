import { afterEach, describe, expect, it, vi } from "vitest";
import type { WebsocketProvider } from "y-websocket";
import { createProviderFactory } from "../../src/provider/provider-factory";
import type { ConnectionStatus } from "../../src/provider/status";
import { startTestServer } from "../helpers/server";
import { trackSockets } from "../helpers/sockets";

const USER = { id: "u1", name: "Ed One", role: "editor" as const };
const providers: { destroy(): void }[] = [];
const servers: { close(): Promise<void> }[] = [];

afterEach(async () => {
  vi.unstubAllGlobals();
  for (const provider of providers.splice(0)) provider.destroy();
  for (const server of servers.splice(0)) await server.close();
});

const waitFor = async (check: () => boolean, ms = 4000) => {
  const deadline = Date.now() + ms;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("waitFor timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

async function setup(getToken: () => Promise<string>, accepted: Set<string>) {
  const seen: string[] = [];
  const server = await startTestServer({
    authenticate: async (token) => {
      seen.push(token);
      return accepted.has(token) ? USER : null;
    },
  });
  servers.push(server);
  const sockets = trackSockets();
  const statuses: ConnectionStatus[] = [];
  const factory = createProviderFactory({
    serverUrl: server.url,
    token: "t1",
    getToken,
    onStatus: (status) => statuses.push(status),
  });
  const provider = factory("doc-refresh", new Map()) as unknown as WebsocketProvider;
  providers.push(provider);
  provider.connect();
  return { seen, sockets, statuses, provider };
}

const connected = (statuses: ConnectionStatus[]) => statuses.at(-1)?.state === "connected";

describe("token refresh", () => {
  it("reconnects with a fresh token after a dropped connection", async () => {
    const accepted = new Set(["t1"]);
    const getToken = vi.fn(() => Promise.resolve("t2"));
    const { seen, sockets, statuses } = await setup(getToken, accepted);
    await waitFor(() => connected(statuses));
    accepted.delete("t1");
    accepted.add("t2");
    statuses.length = 0;
    sockets[0]!.close(1000);
    await waitFor(() => connected(statuses));
    expect(seen.at(-1)).toBe("t2");
    expect(statuses.some((s) => s.state === "rejected")).toBe(false);
  });

  it("retries once on 4401 after a prior sync", async () => {
    const accepted = new Set(["t1"]);
    const getToken = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return "t2";
    });
    const { seen, sockets, statuses } = await setup(getToken, accepted);
    await waitFor(() => connected(statuses));
    accepted.delete("t1");
    accepted.add("t2");
    statuses.length = 0;
    sockets[0]!.close(1000);
    await waitFor(() => connected(statuses));
    expect(seen.filter((t) => t === "t1")).toHaveLength(2);
    expect(seen.at(-1)).toBe("t2");
    expect(statuses.some((s) => s.state === "rejected")).toBe(false);
  });

  it("stays rejected when the refreshed token is the same", async () => {
    const accepted = new Set(["t1"]);
    const getToken = vi.fn(() => Promise.resolve("t1"));
    const { sockets, statuses } = await setup(getToken, accepted);
    await waitFor(() => connected(statuses));
    accepted.clear();
    sockets[0]!.close(1000);
    await waitFor(() => statuses.at(-1)?.state === "rejected");
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(statuses.at(-1)).toEqual({ state: "rejected", code: 4401 });
    expect(getToken.mock.calls.length).toBeLessThanOrEqual(3);
  });

  it("first connection with a bad token stays rejected", async () => {
    const getToken = vi.fn(() => Promise.resolve("t2"));
    const { statuses } = await setup(getToken, new Set());
    await waitFor(() => statuses.at(-1)?.state === "rejected");
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(statuses.at(-1)).toEqual({ state: "rejected", code: 4401 });
    expect(getToken).not.toHaveBeenCalled();
  });

  it("stops after one retry when every refreshed token is rejected", async () => {
    const accepted = new Set(["t1"]);
    let issued = 1;
    const getToken = vi.fn(() => Promise.resolve(`t${++issued}`));
    const { sockets, statuses } = await setup(getToken, accepted);
    await waitFor(() => connected(statuses));
    accepted.clear();
    sockets[0]!.close(1000);
    await waitFor(() => statuses.at(-1)?.state === "rejected");
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(statuses.at(-1)).toEqual({ state: "rejected", code: 4401 });
    expect(getToken.mock.calls.length).toBeLessThanOrEqual(2);
  });
});
