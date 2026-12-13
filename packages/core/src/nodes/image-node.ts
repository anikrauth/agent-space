import {
  $applyNodeReplacement,
  $getDocument,
  DecoratorNode,
  type DOMExportOutput,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";

export type SerializedImageNode = Spread<
  { src: string; alt: string; width: number | null },
  SerializedLexicalNode
>;

export type ImageNodeInit = { src: string; alt?: string; width?: number | null };

export class ImageNode extends DecoratorNode<null> {
  __src: string;
  __alt: string;
  __width: number | null;

  constructor(src: string, alt = "", width: number | null = null, key?: NodeKey) {
    super(key);
    this.__src = src;
    this.__alt = alt;
    this.__width = width;
  }

  static getType(): string {
    return "image";
  }

  static clone(node: ImageNode): ImageNode {
    return new ImageNode(node.__src, node.__alt, node.__width, node.__key);
  }

  static importJSON(serialized: SerializedImageNode): ImageNode {
    return $createImageNode({
      src: serialized.src,
      alt: serialized.alt,
      width: serialized.width,
    });
  }

  exportJSON(): SerializedImageNode {
    return {
      type: "image",
      version: 1,
      src: this.__src,
      alt: this.__alt,
      width: this.__width,
    };
  }

  createDOM(): HTMLElement {
    const element = $getDocument().createElement("img");
    this.writeAttrs(element);
    return element;
  }

  exportDOM(): DOMExportOutput {
    const element = $getDocument().createElement("img");
    this.writeAttrs(element);
    return { element };
  }

  updateDOM(prev: ImageNode, dom: HTMLElement): boolean {
    if (prev.__src !== this.__src || prev.__alt !== this.__alt || prev.__width !== this.__width) {
      this.writeAttrs(dom);
    }
    return false;
  }

  private writeAttrs(element: HTMLElement): void {
    element.setAttribute("src", this.__src);
    element.setAttribute("alt", this.__alt);
    if (this.__width === null) element.removeAttribute("width");
    else element.setAttribute("width", String(this.__width));
  }

  getSrc(): string {
    return this.getLatest().__src;
  }

  getAlt(): string {
    return this.getLatest().__alt;
  }

  getWidth(): number | null {
    return this.getLatest().__width;
  }

  isInline(): false {
    return false;
  }

  decorate(): null {
    return null;
  }
}

export function $createImageNode({ src, alt = "", width = null }: ImageNodeInit): ImageNode {
  return $applyNodeReplacement(new ImageNode(src, alt, width));
}

export function $isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
  return node instanceof ImageNode;
}
