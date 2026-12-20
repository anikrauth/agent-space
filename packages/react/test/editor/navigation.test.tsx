import { cleanup, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { WebsocketProvider } from "y-websocket";
import { $createParagraphNode, $createTextNode, $getRoot } from "lexical";
import { connect, connectPresence, disconnectAll, docTexts, paragraphs, until } from "../helpers/client";
import { renderEditor } from "../helpers/render";
import { startTestServer } from "../helpers/server";
import { trackSockets } from "../helpers/sockets";

let server: Awaited<ReturnType<typeof startTestServer>>;
let sockets: WebSocket[];
const destroy = vi.spyOn(WebsocketProvider.prototype, "destroy");
const socketsFor = (docId: string) => sockets.filter((s) => s.url.includes(`/sync/${docId}?`));
const destroyedProvider = (docId: string) =>
  destroy.mock.contexts.find((p) => (p as WebsocketProvider).roomname === docId) as
    | WebsocketProvider
    | undefined;

beforeAll(async () => {
  server = await startTestServer({
    seed: (docId) => paragraphs(docId === "nav-a" ? "A text" : "B text"),
  });
  sockets = trackSockets();
});

afterEach(() => {
  cleanup();
  disconnectAll();
});

afterAll(async () => {
  vi.unstubAllGlobals();
  destroy.mockRestore();
  await server.close();
});

describe("editor lifecycle", () => {
  it("switching docId remounts cleanly", async () => {
    const view = renderEditor(server.url, { docId: "nav-a" });
    await waitFor(() => expect(view.content().textContent).toContain("A text"), { timeout: 2000 });
    await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    const [socketA] = socketsFor("nav-a");
    expect(socketA).toBeDefined();

    view.rerenderWith({ docId: "nav-b" });
    await waitFor(() => expect(view.content().textContent).toContain("B text"), { timeout: 2000 });
    expect(view.content().textContent).not.toContain("A text");
    await waitFor(() => expect(socketA!.readyState).toBe(WebSocket.CLOSED), { timeout: 2000 });
    await waitFor(() => expect(destroyedProvider("nav-a")?.doc.isDestroyed).toBe(true));
    expect(destroyedProvider("nav-b")).toBeUndefined();

    const a = await connect(server.url, "nav-a");
    const texts = await docTexts(a);
    expect(texts).toContain("A text");
    expect(texts).not.toContain("B text");
  });

  it("unmount destroys the provider and its doc", async () => {
    const view = renderEditor(server.url, { docId: "nav-unmount" });
    await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    view.unmount();
    await waitFor(() => expect(destroyedProvider("nav-unmount")?.doc.isDestroyed).toBe(true));
  });

  it("a new inline getToken does not refetch or reconnect", async () => {
    const first = vi.fn(() => Promise.resolve("ed1"));
    const view = renderEditor(server.url, { docId: "nav-token", getToken: first });
    await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    const second = vi.fn(() => Promise.resolve("ed2"));
    view.rerenderWith({ docId: "nav-token", getToken: second });
    view.rerenderWith({ docId: "nav-token", getToken: () => Promise.resolve("ed1") });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    expect(socketsFor("nav-token")).toHaveLength(1);
    expect(socketsFor("nav-token")[0]!.readyState).toBe(WebSocket.OPEN);
    expect(view.sink.status?.state).toBe("connected");
  });

  it("changing user without a key reconnects as the new user", async () => {
    const seen: string[] = [];
    const own = await startTestServer({
      authenticate: async (token) => {
        seen.push(token);
        return { id: token, name: token, role: "editor" };
      },
    });
    try {
      const view = renderEditor(own.url, { docId: "nav-user", getToken: () => Promise.resolve("ed1") });
      await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
      const watcher = await connectPresence(own.url, "nav-user", { name: "Watcher", color: "#000" }, "watch");
      const names = () =>
        [...watcher.awareness.getStates().values()].map((s) => (s as { name?: string }).name);
      await waitFor(() => expect(names()).toContain("Ed One"), { timeout: 2000 });

      const next = { id: "u2", name: "Ed Two", color: "#dc2626" };
      view.rerenderWith({ docId: "nav-user", getToken: () => Promise.resolve("ed2"), user: next });
      await waitFor(() => expect(names()).toContain("Ed Two"), { timeout: 3000 });
      expect(names()).not.toContain("Ed One");
      expect(seen.filter((t) => t !== "watch").at(-1)).toBe("ed2");
      await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    } finally {
      await own.close();
    }
  });

  it("StrictMode remount keeps the provider alive", async () => {
    const view = renderEditor(server.url, { docId: "nav-strict", strict: true });
    await waitFor(() => expect(view.content().textContent).toContain("B text"), { timeout: 2000 });
    await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(destroyedProvider("nav-strict")).toBeUndefined();
    view.editor().update(() => {
      $getRoot().append($createParagraphNode().append($createTextNode("Strict edit")));
    });
    const other = await connect(server.url, "nav-strict");
    await until(async () => (await docTexts(other)).includes("Strict edit"));
  });
});
