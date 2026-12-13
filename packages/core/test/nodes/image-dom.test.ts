// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { createDocEditor } from "../../src/editor";
import { $createImageNode, ImageNode } from "../../src/nodes";

describe("image node DOM", () => {
  it("image node renders src/alt/width", () => {
    const editor = createDocEditor();
    editor.update(
      () => {
        const node = $createImageNode({ src: "https://x.test/a.png", alt: "A", width: 320 });
        const img = node.createDOM();
        expect(img.tagName).toBe("IMG");
        expect(img.getAttribute("src")).toBe("https://x.test/a.png");
        expect(img.getAttribute("alt")).toBe("A");
        expect(img.getAttribute("width")).toBe("320");

        const next = new ImageNode("https://x.test/b.png", "A", null);
        expect(next.updateDOM(node, img)).toBe(false);
        expect(img.getAttribute("src")).toBe("https://x.test/b.png");
        expect(img.hasAttribute("width")).toBe(false);
      },
      { discrete: true },
    );
  });
});
