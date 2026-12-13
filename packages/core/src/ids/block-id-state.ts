import { $getState, createState, type LexicalNode } from "lexical";
import { isBlockId } from "./create-id";

export const blockIdState = createState("id", {
  parse: (v) => (isBlockId(v) ? v : null),
});

export function $getBlockId(node: LexicalNode): string | null {
  return $getState(node, blockIdState);
}
