import { describe, expect, expectTypeOf, it } from "vitest";
import type {
  AgentspaceProviderProps,
  ConnectionStatus,
  DocEditorRootProps,
  DocumentState,
  EditorUser,
} from "../../src/index";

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

  it("exports the prop and state types", () => {
    expectTypeOf<DocEditorRootProps["user"]>().toEqualTypeOf<EditorUser>();
    expectTypeOf<EditorUser>().toEqualTypeOf<{ id: string; name: string; color: string }>();
    expectTypeOf<AgentspaceProviderProps["serverUrl"]>().toEqualTypeOf<string>();
    expectTypeOf<AgentspaceProviderProps["uploadImage"]>().toEqualTypeOf<
      ((file: File) => Promise<string>) | undefined
    >();
    expectTypeOf<DocumentState["status"]>().toEqualTypeOf<ConnectionStatus>();
  });
});
