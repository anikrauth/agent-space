import { setTitle } from "@agentspace/core";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import * as Y from "yjs";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useDocument } from "../../src/hooks/use-document";
import { useEditorHandle } from "../../src/hooks/use-editor-handle";
import { usePresence } from "../../src/presence/use-presence";
import { connect, disconnectAll, paragraphs } from "../helpers/client";
import { startTestServer } from "../helpers/server";
import { renderRoot } from "./harness";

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

describe("useDocument", () => {
  it("useDocument reflects status and title", async () => {
    const seen: string[] = [];
    let latest: ReturnType<typeof useDocument> | undefined;
    let contentAtFirstConnected: number | undefined;
    function Probe() {
      latest = useDocument();
      if (seen.at(-1) !== latest.status.state) seen.push(latest.status.state);
      if (latest.status.state === "connected" && contentAtFirstConnected === undefined) {
        contentAtFirstConnected = latest.ydoc?.get("root", Y.XmlText).length ?? 0;
      }
      return null;
    }
    renderRoot(<Probe />, { url: server.url, docId: "use-doc-1" });
    await waitFor(() => expect(latest?.status.state).toBe("connected"), { timeout: 2000 });
    expect(seen).toEqual(["connecting", "connected"]);
    expect(contentAtFirstConnected).toBeGreaterThan(0);
    expect(latest?.ydoc).not.toBeNull();
    const agent = await connect(server.url, "use-doc-1");
    setTitle(agent, "Q3");
    await waitFor(() => expect(latest?.title).toBe("Q3"), { timeout: 2000 });
  });

  it("hooks outside Root throw", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const hooks: (() => unknown)[] = [useDocument, useEditorHandle, usePresence];
    for (const hook of hooks) expect(() => renderHook(hook)).toThrow(/DocEditor\.Root/);
    quiet.mockRestore();
  });
});
