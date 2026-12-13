import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { getTitle, setTitle } from "../../src/yjs/meta";

describe("title", () => {
  it("defaults and sets", () => {
    const doc = new Y.Doc();
    expect(getTitle(doc)).toBe("Untitled");
    setTitle(doc, "Q3");
    expect(getTitle(doc)).toBe("Q3");
  });
});
