// Undoing the insertion of a v1 text node or block would orphan text other clients typed into it, so an occupied marker or block is kept; one undo pops one step, even when every change in that step is kept.
import * as Y from "yjs";
import { blockOf, isBlockOccupied, isTextMarkerOccupied, markerOf } from "./undo-occupancy";

const wrapped = new WeakSet<object>();

export function isUndoManager(origin: unknown): origin is Y.UndoManager {
  if (typeof origin !== "object" || origin === null) return false;
  const candidate = origin as { deleteFilter?: unknown; undoStack?: unknown };
  return typeof candidate.deleteFilter === "function" && Array.isArray(candidate.undoStack);
}

const mayDelete = (item: Y.Item, undoer: number): boolean => {
  const block = blockOf(item);
  if (block !== null && isBlockOccupied(block, undoer)) return false;
  const marker = markerOf(item);
  return marker === null || !isTextMarkerOccupied(marker);
};

const wrap = (manager: Y.UndoManager, doc: Y.Doc): void => {
  if (wrapped.has(manager)) return;
  wrapped.add(manager);
  const previous = manager.deleteFilter;
  manager.deleteFilter = (item) => previous(item) && mayDelete(item, doc.clientID);
};

const poppedStack = (manager: Y.UndoManager): unknown[] | null => {
  if (manager.undoing) return manager.undoStack;
  return manager.redoing ? manager.redoStack : null;
};

export function registerUndoFilter(doc: Y.Doc): void {
  let held: { stack: unknown[]; below: unknown[] } | null = null;
  doc.on("beforeTransaction", (tr: Y.Transaction) => {
    const manager = tr.origin;
    if (!isUndoManager(manager)) return;
    wrap(manager, doc);
    const stack = poppedStack(manager);
    if (stack !== null) held = { stack, below: stack.splice(0, stack.length - 1) };
  });
  doc.on("afterTransaction", () => {
    if (held === null) return;
    held.stack.unshift(...held.below);
    held = null;
  });
}
