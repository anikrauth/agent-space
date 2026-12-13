import { cleanup, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { connectPresence, disconnectAll, paragraphs } from "../helpers/client";
import { ready } from "../helpers/editing";
import { renderEditor } from "../helpers/render";
import { startTestServer } from "../helpers/server";

let server: Awaited<ReturnType<typeof startTestServer>>;

beforeAll(async () => {
  server = await startTestServer({ seed: paragraphs("Hello") });
});

afterEach(() => {
  cleanup();
  disconnectAll();
});

afterAll(async () => {
  await server.close();
});

describe("presence", () => {
  it("presence shows remote user", async () => {
    const view = renderEditor(server.url, { docId: "presence-1" });
    await ready(view);
    const list = () => view.container.querySelectorAll("[role=toolbar] ul.as-presence > li");
    expect(list()).toHaveLength(0);
    const remote = await connectPresence(server.url, "presence-1", { name: "Ben", color: "#f00" });
    await waitFor(() => expect(list()).toHaveLength(1), { timeout: 2000 });
    const item = list()[0] as HTMLElement;
    expect(item.getAttribute("title")).toBe("Ben");
    expect(item.textContent).toBe("B");
    expect(item.style.backgroundColor).toBe("#f00");
    remote.destroy();
    await waitFor(() => expect(list()).toHaveLength(0), { timeout: 2000 });
  });
});
