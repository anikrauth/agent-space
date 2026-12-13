import { $getRoot } from "lexical";
import fc from "fast-check";
import { describe, it } from "vitest";
import { createDocEditor } from "../../src/editor";
import { $getBlockId } from "../../src/ids/block-id-state";
import { isBlockId } from "../../src/ids/create-id";
import { collectBlocks } from "../../src/ids/ensure-ids";
import { registerBlockIds } from "../../src/ids/register";
import { $applyOp, type Op } from "../helpers/ops";

const n = fc.nat(1000);
const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    kind: fc.constant("insert" as const),
    target: n,
    text: fc.string({ maxLength: 12 }),
  }),
  fc.record({ kind: fc.constant("split" as const), target: n, offset: n }),
  fc.record({ kind: fc.constant("merge" as const), target: n }),
  fc.record({ kind: fc.constant("duplicate" as const), target: n, before: fc.boolean() }),
  fc.record({ kind: fc.constant("delete" as const), target: n }),
);

function assertUnique(editor: ReturnType<typeof createDocEditor>): void {
  const ids = editor
    .getEditorState()
    .read(() => collectBlocks($getRoot(), []).map((node) => $getBlockId(node)));
  if (!ids.every(isBlockId)) throw new Error(`invalid id in ${JSON.stringify(ids)}`);
  if (new Set(ids).size !== ids.length) throw new Error(`duplicate id in ${JSON.stringify(ids)}`);
}

describe("block ids property", () => {
  it("ids unique after random edits", () => {
    fc.assert(
      fc.property(fc.array(opArb, { minLength: 1, maxLength: 30 }), (ops) => {
        const editor = createDocEditor();
        registerBlockIds(editor);
        editor.update(() => $applyOp({ kind: "insert", target: 0, text: "seed" }), {
          discrete: true,
        });
        for (const op of ops) {
          editor.update(() => $applyOp(op), { discrete: true });
          assertUnique(editor);
        }
      }),
      { numRuns: 200 },
    );
  });
});
