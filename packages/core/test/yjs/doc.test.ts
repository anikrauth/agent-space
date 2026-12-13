import type { SerializedEditorState } from "lexical";
import { describe, expect, it } from "vitest";
import { isBlockId } from "../../src/ids/create-id";
import { createYDoc, readDoc } from "../../src/yjs/doc";
import { fixture } from "../nodes/fixture";

type Block = { type: string; $?: { id?: string }; children?: Block[] };

describe("createYDoc and readDoc", () => {
  it("block ids survive a Yjs round trip", async () => {
    const ydoc = await createYDoc();
    const first = (await readDoc(ydoc)).root.children[0] as Block;
    const second = (await readDoc(ydoc)).root.children[0] as Block;
    expect(isBlockId(first.$?.id)).toBe(true);
    expect(second.$?.id).toBe(first.$?.id);
  });

  it("createYDoc with content round-trips", async () => {
    const out = await readDoc(await createYDoc({ content: fixture as unknown as SerializedEditorState }));
    const strip = (value: unknown): unknown =>
      JSON.parse(JSON.stringify(value, (key, v) => (key === "$" ? undefined : v)));
    expect(strip(out.root.children)).toEqual(strip(fixture.root.children));
  });

  it("new doc has one paragraph", async () => {
    const { root } = await readDoc(await createYDoc());
    expect(root.children).toHaveLength(1);
    expect(root.children[0]?.type).toBe("paragraph");
  });
});
