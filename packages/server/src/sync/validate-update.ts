import * as Y from "yjs";
import { ALLOWED_NODE_TYPES, NODE_TYPE_KEY } from "./node-types";

export class InvalidUpdateError extends Error {}

function assertNodeType(item: Y.Item): void {
  const { content } = item;
  if (content instanceof Y.ContentDeleted) return;
  const value = content instanceof Y.ContentAny && content.arr.length === 1 ? content.arr[0] : undefined;
  if (typeof value !== "string" || !ALLOWED_NODE_TYPES.has(value)) {
    throw new InvalidUpdateError("update names an unknown node type");
  }
}

export function assertValidUpdate(update: Uint8Array): void {
  for (const struct of Y.decodeUpdate(update).structs) {
    if (struct instanceof Y.Item && struct.parentSub === NODE_TYPE_KEY) assertNodeType(struct);
  }
}
