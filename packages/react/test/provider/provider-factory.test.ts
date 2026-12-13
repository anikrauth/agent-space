import { afterEach, beforeAll, afterAll, describe, expect, it } from "vitest";
import type { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";
import { createProviderFactory } from "../../src/provider/provider-factory";
import type { ConnectionStatus } from "../../src/provider/status";
import { startTestServer } from "../helpers/server";

let server: Awaited<ReturnType<typeof startTestServer>>;
const providers: { destroy(): void }[] = [];

beforeAll(async () => {
  server = await startTestServer();
});

afterEach(() => {
  for (const provider of providers.splice(0)) provider.destroy();
});

afterAll(async () => {
  await server.close();
});

function setup(token: string) {
  const statuses: ConnectionStatus[] = [];
  const docMap = new Map<string, Y.Doc>();
  const factory = createProviderFactory({
    serverUrl: server.url,
    token,
    onStatus: (status) => statuses.push(status),
  });
  const provider = factory("doc-1", docMap) as unknown as WebsocketProvider;
  providers.push(provider);
  return { statuses, docMap, provider };
}

const waitFor = async (check: () => boolean, ms = 3000) => {
  const deadline = Date.now() + ms;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("waitFor timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

describe("createProviderFactory", () => {
  it("registers doc and passes token", () => {
    const { docMap, provider } = setup("ed1");
    expect(docMap.get("doc-1")).toBe(provider.doc);
    expect(provider.url).toContain("/sync");
    expect(provider.url).toContain("token=ed1");
  });

  it("installs the undo filter on the doc it creates", () => {
    const { provider } = setup("ed1");
    const undoManager = new Y.UndoManager(provider.doc.getText("t"));
    const initial = undoManager.deleteFilter;
    provider.doc.transact(() => undefined, undoManager);
    expect(undoManager.deleteFilter).not.toBe(initial);
  });

  it("reports connected then rejected", async () => {
    const good = setup("ed1");
    good.provider.connect();
    await waitFor(() => good.statuses.some((s) => s.state === "connected"));

    const bad = setup("bad");
    bad.provider.connect();
    await waitFor(() => bad.statuses.some((s) => s.state === "rejected"));
    expect(bad.statuses.at(-1)).toEqual({ state: "rejected", code: 4401 });
    const seen = bad.statuses.length;
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(bad.statuses).toHaveLength(seen);
  });
});

describe("rejected is terminal", () => {
  it("makes no further connection attempt after a 4401 close and keeps the state", async () => {
    const { statuses, provider } = setup("bad");
    let attempts = 0;
    let closes = 0;
    provider.on("status", ({ status }) => status === "connecting" && attempts++);
    provider.on("connection-close", () => closes++);
    provider.connect();
    await waitFor(() => statuses.some((s) => s.state === "rejected"));
    const after = { attempts, closes, count: statuses.length };

    await new Promise((resolve) => setTimeout(resolve, 1500));

    expect({ attempts, closes, count: statuses.length }).toEqual(after);
    expect(statuses.at(-1)).toEqual({ state: "rejected", code: 4401 });
    expect(provider.shouldConnect).toBe(false);
    expect(provider.ws).toBeNull();
  });
});

describe("connected means synced", () => {
  it("stays connecting from socket open until the first sync, then connects", async () => {
    const log: string[] = [];
    const docMap = new Map<string, Y.Doc>();
    const factory = createProviderFactory({
      serverUrl: server.url,
      token: "ed1",
      onStatus: (status) => log.push(`status:${status.state}`),
    });
    const provider = factory("doc-sync", docMap) as unknown as WebsocketProvider;
    providers.push(provider);
    provider.on("status", ({ status }) => log.push(`socket:${status}`));
    provider.on("sync", (synced) => synced && log.push("sync"));
    provider.connect();
    await waitFor(() => log.includes("status:connected"));
    expect(log.indexOf("socket:connected")).toBeLessThan(log.indexOf("status:connected"));
    expect(log.filter((entry) => entry === "status:connected")).toHaveLength(1);
    expect(log.indexOf("status:connected")).toBeLessThanOrEqual(log.indexOf("sync"));
    expect(log.slice(0, log.indexOf("socket:connected")).includes("status:connected")).toBe(false);
  });
});

describe("reconnect", () => {
  it("goes disconnected then connecting, and connects again only after its sync", async () => {
    const log: string[] = [];
    const factory = createProviderFactory({
      serverUrl: server.url,
      token: "ed1",
      onStatus: (status) => log.push(`status:${status.state}`),
    });
    const provider = factory("doc-reconnect", new Map()) as unknown as WebsocketProvider;
    providers.push(provider);
    provider.on("status", ({ status }) => status === "connected" && log.push("socket:open"));
    provider.on("sync", (synced) => log.push(synced ? "sync:true" : "sync:false"));
    provider.connect();
    await waitFor(() => log.includes("status:connected"));

    provider.ws!.close();
    await waitFor(() => log.filter((entry) => entry === "status:connected").length === 2);

    const statuses = log.filter((entry) => entry.startsWith("status:"));
    expect(statuses).toEqual([
      "status:connecting",
      "status:connected",
      "status:disconnected",
      "status:connecting",
      "status:connected",
    ]);
    const secondOpen = log.lastIndexOf("socket:open");
    expect(secondOpen).toBeGreaterThan(log.indexOf("status:disconnected"));
    expect(log.indexOf("status:connected", secondOpen)).toBeGreaterThan(secondOpen);
    expect(log.slice(log.indexOf("status:disconnected"), secondOpen)).not.toContain(
      "status:connected",
    );
    expect(log).toContain("sync:false");
  });
});
