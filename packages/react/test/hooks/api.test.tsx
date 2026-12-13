import { describe, expect, it } from "vitest";

describe("public API", () => {
  it("public API", async () => {
    const exports = Object.keys(await import("../../src/index")).sort();
    expect(exports).toEqual([
      "AgentspaceProvider",
      "DocEditor",
      "LinkPopover",
      "PresenceList",
      "useDocument",
      "useEditorHandle",
      "usePresence",
    ]);
  });
});
