import { cleanup, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { SHORTCUTS } from "../../src/toolbar/shortcuts";
import { disconnectAll, paragraphs } from "../helpers/client";
import { press, ready, selectWord } from "../helpers/editing";
import { renderEditor } from "../helpers/render";
import { startTestServer } from "../helpers/server";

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
  const view = renderEditor(server.url, { docId: `shortcuts-${++n}` });
  await ready(view);
  selectWord(view.editor(), true);
  return view;
};

describe("shortcuts", () => {
  it("declares the shortcut keys", () => {
    expect(SHORTCUTS.map((s) => s.keys)).toEqual([
      "mod+k",
      "mod+alt+1",
      "mod+alt+2",
      "mod+alt+3",
      "mod+alt+0",
      "mod+shift+7",
      "mod+shift+8",
      "mod+shift+9",
    ]);
  });

  it("heading shortcut", async () => {
    const view = await open();
    press(view.content(), "mod+alt+2");
    await waitFor(() => expect(view.content().querySelector("h2")).not.toBeNull());
    press(view.content(), "mod+alt+0");
    await waitFor(() => expect(view.content().querySelector("h2")).toBeNull());
  });

  it("list shortcuts toggle", async () => {
    const view = await open();
    press(view.content(), "mod+shift+8");
    await waitFor(() => expect(view.content().querySelector("ul > li")).not.toBeNull());
    press(view.content(), "mod+shift+8");
    await waitFor(() => expect(view.content().querySelector("ul")).toBeNull());
    press(view.content(), "mod+shift+7");
    await waitFor(() => expect(view.content().querySelector("ol > li")).not.toBeNull());
  });

  it("ignores unbound keys", async () => {
    const view = await open();
    press(view.content(), "mod+alt+5");
    expect(view.content().querySelector("h1, h2, h3")).toBeNull();
  });
});
