import { cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { disconnectAll, paragraphs } from "../helpers/client";
import { ready, selectWord } from "../helpers/editing";
import { renderEditor } from "../helpers/render";
import { startTestServer } from "../helpers/server";

let server: Awaited<ReturnType<typeof startTestServer>>;
let docCount = 0;
const nextDoc = () => `image-paste-${docCount++}`;

beforeAll(async () => {
  server = await startTestServer({ seed: paragraphs("Hello") });
});

afterEach(() => {
  cleanup();
  disconnectAll();
  vi.restoreAllMocks();
});

afterAll(() => server.close());

const png = () => new File([new Uint8Array([137, 80, 78, 71])], "a.png", { type: "image/png" });

const pasteFiles = (element: Element, files: File[]) =>
  fireEvent.paste(element, {
    clipboardData: { files, items: [], types: ["Files"], getData: () => "" },
  });

const pasteText = (element: Element, text: string) =>
  fireEvent.paste(element, {
    clipboardData: {
      files: [],
      items: [],
      types: ["text/plain"],
      getData: (type: string) => (type === "text/plain" ? text : ""),
    },
  });

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("image paste", () => {
  it("pasting an image file uploads it and inserts an image", async () => {
    const uploadImage = vi.fn().mockResolvedValue("https://x.test/a.png");
    const view = renderEditor(server.url, { docId: nextDoc(), uploadImage });
    await ready(view);
    selectWord(view.editor(), true);

    pasteFiles(view.content(), [png()]);

    await waitFor(() => expect(view.content().querySelectorAll("img")).toHaveLength(1));
    expect(view.content().querySelector("img")!.getAttribute("src")).toBe("https://x.test/a.png");
    expect(view.content().querySelector("img")!.getAttribute("alt")).toBe("a.png");
    expect(uploadImage).toHaveBeenCalledTimes(1);
  });

  it("pasting without uploadImage does not insert an image", async () => {
    const view = renderEditor(server.url, { docId: nextDoc() });
    await ready(view);
    selectWord(view.editor(), true);

    pasteFiles(view.content(), [png()]);
    await settle();

    expect(view.content().querySelector("img")).toBeNull();
  });

  it("text paste still works when uploadImage is set", async () => {
    const uploadImage = vi.fn().mockResolvedValue("https://x.test/a.png");
    const view = renderEditor(server.url, { docId: nextDoc(), uploadImage });
    await ready(view);
    selectWord(view.editor(), true);

    pasteText(view.content(), "pasted words");

    await waitFor(() => expect(view.content().textContent).toContain("pasted words"));
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("a failed upload inserts nothing and logs", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const uploadImage = vi.fn().mockRejectedValue(new Error("boom"));
    const view = renderEditor(server.url, { docId: nextDoc(), uploadImage });
    await ready(view);
    selectWord(view.editor(), true);

    pasteFiles(view.content(), [png()]);

    await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
    expect(error.mock.calls[0]![0]).toBeInstanceOf(Error);
    expect(view.content().querySelector("img")).toBeNull();
  });

  it("an unsafe upload result inserts nothing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const uploadImage = vi.fn().mockResolvedValue("javascript:x");
    const view = renderEditor(server.url, { docId: nextDoc(), uploadImage });
    await ready(view);
    selectWord(view.editor(), true);

    pasteFiles(view.content(), [png()]);

    await waitFor(() => expect(uploadImage).toHaveBeenCalledTimes(1));
    await settle();
    expect(view.content().querySelector("img")).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("a viewer's paste does not upload", async () => {
    const uploadImage = vi.fn().mockResolvedValue("https://x.test/a.png");
    const view = renderEditor(server.url, { docId: nextDoc(), uploadImage, readOnly: true });
    await waitFor(() => expect(view.content().textContent).toContain("Hello"), { timeout: 2000 });

    pasteFiles(view.content(), [png()]);
    await settle();

    expect(uploadImage).not.toHaveBeenCalled();
    expect(view.content().querySelector("img")).toBeNull();
  });
});
