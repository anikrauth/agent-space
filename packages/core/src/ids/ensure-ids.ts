import { $getRoot, $isElementNode, $setState, type LexicalNode, type NodeKey } from "lexical";
import { BLOCK_NODE_TYPES } from "../nodes";
import { $getBlockId, blockIdState } from "./block-id-state";
import { createBlockId } from "./create-id";

const BLOCK_TYPES = new Set(BLOCK_NODE_TYPES);

export function collectBlocks(node: LexicalNode, out: LexicalNode[]): LexicalNode[] {
  if (BLOCK_TYPES.has(node.getType())) out.push(node);
  if ($isElementNode(node)) {
    for (const child of node.getChildren()) collectBlocks(child, out);
  }
  return out;
}

function pickKeeper(group: LexicalNode[], id: string, prev: ReadonlyMap<NodeKey, string>) {
  return group.find((n) => prev.get(n.getKey()) === id) ?? group[0];
}

export function $ensureBlockIds(prevKeyToId: ReadonlyMap<NodeKey, string>): number {
  const blocks = collectBlocks($getRoot(), []);
  const groups = new Map<string, LexicalNode[]>();
  const stale: LexicalNode[] = [];
  for (const node of blocks) {
    const id = $getBlockId(node);
    if (id === null) {
      stale.push(node);
      continue;
    }
    const group = groups.get(id);
    if (group) group.push(node);
    else groups.set(id, [node]);
  }
  for (const [id, group] of groups) {
    if (group.length < 2) continue;
    const keeper = pickKeeper(group, id, prevKeyToId);
    for (const node of group) if (node !== keeper) stale.push(node);
  }
  const taken = new Set(groups.keys());
  for (const node of stale) {
    let id = createBlockId();
    while (taken.has(id)) id = createBlockId();
    taken.add(id);
    $setState(node, blockIdState, id);
  }
  return stale.length;
}
