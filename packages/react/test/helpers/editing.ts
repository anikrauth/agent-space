import { fireEvent, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { $getRoot, $isTextNode, type LexicalEditor } from "lexical";
import type { renderEditor } from "./render";

type View = ReturnType<typeof renderEditor>;

export async function ready(view: View): Promise<void> {
  await waitFor(() => expect(view.sink.status?.state).toBe("connected"), { timeout: 2000 });
  await waitFor(() => expect(view.content().textContent).toContain("Hello"), { timeout: 2000 });
  await waitFor(() => expect(view.content().getAttribute("contenteditable")).toBe("true"));
}

export function selectWord(editor: LexicalEditor, collapsed = false): void {
  editor.update(() => {
    const node = $getRoot().getFirstDescendant();
    if (!$isTextNode(node)) throw new Error("no text");
    const end = collapsed ? 0 : node.getTextContentSize();
    node.select(0, end);
  });
}

export function press(element: Element, keys: string, code?: string): void {
  const parts = keys.split("+");
  const key = parts[parts.length - 1]!;
  const keyCode = code ?? (/^\d$/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`);
  fireEvent.keyDown(element, {
    key,
    code: keyCode,
    metaKey: parts.includes("mod"),
    ctrlKey: parts.includes("mod"),
    altKey: parts.includes("alt"),
    shiftKey: parts.includes("shift"),
  });
}
