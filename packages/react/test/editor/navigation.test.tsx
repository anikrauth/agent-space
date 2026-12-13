import { cleanup, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { connect, disconnectAll, docTexts, paragraphs } from "../helpers/client";
import { renderEditor } from "../helpers/render";
import { startTestServer } from "../helpers/server";

let server: Awaited<ReturnType<typeof startTestServer>>;
const sockets: WebSocket[] = [];

beforeAll(async () => {
  server = await startTestServer({
    seed: (docId) => paragraphs(docId === "nav-a" ? "A text" : "B text"),
  });
  const Base = globalThis.WebSocket;
  vi.stubGlobal(
    "WebSocket",
    class extends Base {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        sockets.push(this);
      }
    },
  );
});

afterEach(() => {
  cleanup();
  disconnectAll();
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await server.close();
});

describe("switching docId", () => {
  it("switching docId remounts cleanly", async () => {
    const view = renderEditor(server.url, { docId: "nav-a" });
    await waitFor(() => expect(view.content().textContent).toContain("A text"), { timeout: 2000 });
    await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
    const socketA = sockets.find((s) => s.url.includes("/sync/nav-a"));
    expect(socketA).toBeDefined();

    view.rerenderWith({ docId: "nav-b" });
    await waitFor(() => expect(view.content().textContent).toContain("B text"), { timeout: 2000 });
    expect(view.content().textContent).not.toContain("A text");
    await waitFor(() => expect(socketA!.readyState).toBe(WebSocket.CLOSED), { timeout: 2000 });

    const a = await connect(server.url, "nav-a");
    const texts = await docTexts(a);
    expect(texts).toContain("A text");
    expect(texts).not.toContain("B text");
  });
});
