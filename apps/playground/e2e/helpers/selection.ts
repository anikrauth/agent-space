import type { Page } from "@playwright/test";

export type SelectionTarget = "end" | { fromParagraph: number; toParagraph: number };

export const setSelection = (page: Page, target: SelectionTarget) =>
  page.evaluate(async (wanted) => {
    const root = document.querySelector(".as-content")!;
    const range = document.createRange();
    if (wanted === "end") {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let last: Node | null = null;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) last = node;
      if (last) range.setStart(last, last.textContent?.length ?? 0);
      else range.setStart(root.lastElementChild ?? root, 0);
      range.collapse(true);
    } else {
      const blocks = root.querySelectorAll(":scope > p");
      range.setStartBefore(blocks[wanted.fromParagraph]!.firstChild!);
      range.setEndAfter(blocks[wanted.toParagraph]!.lastChild!);
    }
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    await new Promise<void>((resolve) => {
      document.addEventListener("selectionchange", () => requestAnimationFrame(() => resolve()), {
        once: true,
      });
      setTimeout(resolve, 150);
    });
  }, target);
