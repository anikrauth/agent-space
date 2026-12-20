// Undoing the insertion of a v1 text node (a Y.Map marker embedded before its characters) would orphan text other clients typed into that node, so the marker is kept while such text survives.
import * as Y from "yjs";

const isTextMarker = (item: Y.Item): boolean =>
  item.parent instanceof Y.XmlText &&
  item.content instanceof Y.ContentType &&
  item.content.type instanceof Y.Map &&
  item.content.type.get("__type") !== "linebreak";

const markerOf = (item: Y.Item): Y.Item | null => {
  if (isTextMarker(item)) return item;
  const owner = item.parent instanceof Y.Map ? item.parent._item : null;
  return owner !== null && isTextMarker(owner) ? owner : null;
};

const contains = (item: Y.Item, id: Y.ID): boolean =>
  id.client === item.id.client &&
  id.clock >= item.id.clock &&
  id.clock < item.id.clock + item.length;

function isOccupied(marker: Y.Item): boolean {
  const run: Y.Item[] = [marker];
  for (let item = marker.right; item !== null; item = item.right) {
    if (item.content instanceof Y.ContentType && !item.deleted) return false;
    const { origin } = item;
    const typedInto =
      !item.deleted &&
      item.content instanceof Y.ContentString &&
      origin !== null &&
      run.some((prior) => contains(prior, origin));
    if (typedInto) return true;
    run.push(item);
  }
  return false;
}

const wrapped = new WeakSet<object>();

export function isUndoManager(origin: unknown): origin is Y.UndoManager {
  if (typeof origin !== "object" || origin === null) return false;
  const candidate = origin as { deleteFilter?: unknown; undoStack?: unknown };
  return typeof candidate.deleteFilter === "function" && Array.isArray(candidate.undoStack);
}

const mayDelete = (item: Y.Item): boolean => {
  const marker = markerOf(item);
  return marker === null || !isOccupied(marker);
};

export function registerUndoFilter(doc: Y.Doc): void {
  doc.on("beforeTransaction", (tr: Y.Transaction) => {
    const manager = tr.origin;
    if (!isUndoManager(manager) || wrapped.has(manager)) return;
    wrapped.add(manager);
    const previous = manager.deleteFilter;
    manager.deleteFilter = (item) => previous(item) && mayDelete(item);
  });
}
