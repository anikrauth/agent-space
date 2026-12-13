import { $createParagraphNode, $getRoot } from "lexical";
import { describe, expect, it } from "vitest";
import { createDocEditor } from "../../src/editor";
import { $ensureBlockIds } from "../../src/ids/ensure-ids";

describe("$ensureBlockIds", () => {
  it("is idempotent", () => {
    const editor = createDocEditor();
    const counts: number[] = [];
    editor.update(
      () => {
        $getRoot().append($createParagraphNode(), $createParagraphNode());
        counts.push($ensureBlockIds(new Map()));
        counts.push($ensureBlockIds(new Map()));
      },
      { discrete: true },
    );
    expect(counts).toEqual([2, 0]);
  });
});
