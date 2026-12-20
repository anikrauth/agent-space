import { afterEach, describe, expect, it } from "vitest";
import type { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";
import { createProviderFactory } from "../../src/provider/provider-factory";

const providers: WebsocketProvider[] = [];

afterEach(() => {
  for (const provider of providers.splice(0)) provider.destroy();
});

const create = (serverUrl: string) => {
  const factory = createProviderFactory({
    serverUrl,
    token: "t",
    getToken: () => Promise.resolve("t"),
    onStatus: () => undefined,
  });
  const provider = factory("doc-1", new Map()) as unknown as WebsocketProvider;
  providers.push(provider);
  return provider;
};

describe("createProviderFactory options", () => {
  it.each(["wss://x.test", "wss://x.test/", "wss://x.test//"])(
    "builds the sync path from %s without a double slash",
    (serverUrl) => {
      expect(create(serverUrl).url).toBe("wss://x.test/sync/doc-1?token=t");
    },
  );

  it("installs the undo filter on the doc it creates", () => {
    const { doc } = create("wss://x.test");
    const undoManager = new Y.UndoManager(doc.getText("t"));
    const initial = undoManager.deleteFilter;
    doc.transact(() => undefined, undoManager);
    expect(undoManager.deleteFilter).not.toBe(initial);
  });
});
