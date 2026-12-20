import { $createParagraphNode, $getRoot, type SerializedEditorState } from "lexical";
import { describe, expect, it } from "vitest";
import { createDocEditor } from "../../src/editor";
import {
  $createHorizontalRuleNode,
  $createImageNode,
  BLOCK_NODE_TYPES,
  HorizontalRuleNode,
  ImageNode,
} from "../../src/nodes";
import { fixture } from "./fixture";

describe("node set", () => {
  it("round-trips every block type", () => {
    const editor = createDocEditor();
    editor.setEditorState(editor.parseEditorState(fixture as unknown as SerializedEditorState));
    expect(editor.getEditorState().toJSON()).toEqual(fixture);
    const types = new Set<string>();
    const walk = (n: { type: string; children?: unknown[] }) => {
      types.add(n.type);
      n.children?.forEach((c) => walk(c as { type: string; children?: unknown[] }));
    };
    walk(fixture.root);
    for (const t of BLOCK_NODE_TYPES) expect(types.has(t), t).toBe(true);
  });

  it("image node keeps attrs", () => {
    const editor = createDocEditor();
    editor.update(
      () => {
        const img = $createImageNode({ src: "https://x.test/a.png", alt: "A", width: 320 });
        $getRoot().append(img);
        const { src, alt, width } = img.exportJSON();
        expect({ src, alt, width }).toEqual({ src: "https://x.test/a.png", alt: "A", width: 320 });
        expect($createImageNode({ src: "https://x.test/b.png" }).exportJSON()).toMatchObject({
          alt: "",
          width: null,
        });
      },
      { discrete: true },
    );
  });

  it("decorators render nothing in core", () => {
    const editor = createDocEditor();
    editor.update(
      () => {
        $getRoot().append($createParagraphNode());
        const hr = $createHorizontalRuleNode();
        const img = $createImageNode({ src: "https://x.test/a.png" });
        expect(hr).toBeInstanceOf(HorizontalRuleNode);
        expect(img).toBeInstanceOf(ImageNode);
        expect(hr.decorate()).toBeNull();
        expect(img.decorate()).toBeNull();
      },
      { discrete: true },
    );
  });
});
