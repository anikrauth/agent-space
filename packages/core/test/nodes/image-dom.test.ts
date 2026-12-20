// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { $generateNodesFromDOM } from "@lexical/html";
import { createDocEditor } from "../../src/editor";
import { $createImageNode, ImageNode, isSafeImageSrc } from "../../src/nodes";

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

  it("isSafeImageSrc accepts http and https only", () => {
    expect(isSafeImageSrc("https://x.test/a.png")).toBe(true);
    expect(isSafeImageSrc("http://x.test/a.png")).toBe(true);
    expect(isSafeImageSrc("javascript:alert(1)")).toBe(false);
    expect(isSafeImageSrc("data:image/png;base64,AAAA")).toBe(false);
    expect(isSafeImageSrc("blob:https://x.test/1")).toBe(false);
    expect(isSafeImageSrc("/a.png")).toBe(false);
    expect(isSafeImageSrc("")).toBe(false);
  });

  it("an unsafe src never reaches the DOM", () => {
    const editor = createDocEditor();
    editor.update(
      () => {
        const unsafe = new ImageNode("javascript:alert(1)", "A", null);
        const img = unsafe.createDOM();
        expect(img.hasAttribute("src")).toBe(false);

        const safe = new ImageNode("https://x.test/a.png", "A", null);
        const live = safe.createDOM();
        expect(live.getAttribute("src")).toBe("https://x.test/a.png");
        expect(unsafe.updateDOM(safe, live)).toBe(false);
        expect(live.hasAttribute("src")).toBe(false);
        expect(unsafe.exportDOM().element).toSatisfy(
          (el: unknown) => !(el as HTMLElement).hasAttribute("src"),
        );
      },
      { discrete: true },
    );
  });

  it("pasted HTML imports safe images and drops unsafe ones", () => {
    const editor = createDocEditor();
    const dom = new DOMParser().parseFromString(
      '<img src="https://x.test/a.png" alt="A" width="40"><img src="javascript:x">',
      "text/html",
    );
    editor.update(
      () => {
        const images = $generateNodesFromDOM(editor, dom).filter(
          (node): node is ImageNode => node instanceof ImageNode,
        );
        expect(images).toHaveLength(1);
        expect(images[0]?.getSrc()).toBe("https://x.test/a.png");
        expect(images[0]?.getAlt()).toBe("A");
        expect(images[0]?.getWidth()).toBe(40);
      },
      { discrete: true },
    );
  });

  it("importJSON blanks an unsafe src", () => {
    const editor = createDocEditor();
    editor.update(
      () => {
        const node = ImageNode.importJSON({
          type: "image",
          version: 1,
          src: "javascript:alert(1)",
          alt: "A",
          width: null,
        });
        expect(node.getSrc()).toBe("");
        const kept = ImageNode.importJSON({
          type: "image",
          version: 1,
          src: "https://x.test/a.png",
          alt: "A",
          width: null,
        });
        expect(kept.getSrc()).toBe("https://x.test/a.png");
      },
      { discrete: true },
    );
  });
});
