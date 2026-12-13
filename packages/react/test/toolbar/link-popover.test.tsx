import { cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { disconnectAll, paragraphs } from "../helpers/client";
import { press, ready, selectWord } from "../helpers/editing";
import { renderEditor } from "../helpers/render";
import { startTestServer } from "../helpers/server";
import { validateUrl } from "../../src/lib/validate-url";

let server: Awaited<ReturnType<typeof startTestServer>>;
let n = 0;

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

const open = async () => {
  const view = renderEditor(server.url, { docId: `link-${++n}` });
  await ready(view);
  selectWord(view.editor());
  press(view.content(), "mod+k");
  const input = await view.findByRole("textbox", { name: "Link URL" });
  return { view, input, store: view.sink.store! };
};

const submit = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: "Enter" });
};

describe("link popover", () => {
  it("validates urls", () => {
    expect(validateUrl("https://a.test")).toBe(true);
    expect(validateUrl("mailto:a@b.test")).toBe(true);
    expect(validateUrl("javascript:alert(1)")).toBe(false);
    expect(validateUrl("nope")).toBe(false);
  });

  it("mod+k opens, Enter applies a link", async () => {
    const { view, input, store } = await open();
    expect(store.getState().linkPopover).toMatchObject({ open: true, kind: "link" });
    submit(input, "https://example.test/");
    await waitFor(() =>
      expect(view.content().querySelector('a[href="https://example.test/"]')).not.toBeNull(),
    );
    expect(store.getState().linkPopover.open).toBe(false);
  });

  it("rejects javascript urls", async () => {
    const { view, input, store } = await open();
    submit(input, "javascript:alert(1)");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(store.getState().linkPopover.open).toBe(true);
    expect(view.content().querySelector("a")).toBeNull();
  });

  it("Escape closes", async () => {
    const { input, store } = await open();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(store.getState().linkPopover.open).toBe(false);
  });

  it("empty url removes the link", async () => {
    const { view, input } = await open();
    submit(input, "https://example.test/");
    await waitFor(() => expect(view.content().querySelector("a")).not.toBeNull());
    selectWord(view.editor());
    press(view.content(), "mod+k");
    const again = await view.findByRole("textbox", { name: "Link URL" });
    expect((again as HTMLInputElement).value).toBe("https://example.test/");
    submit(again, "");
    await waitFor(() => expect(view.content().querySelector("a")).toBeNull());
  });
});
