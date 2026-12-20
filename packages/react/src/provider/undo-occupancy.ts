// A v1 text node is a Y.Map marker embedded before its characters and a v1 element node is a Y.XmlText embedded in its parent; either is occupied while text another client typed into it survives.
import * as Y from "yjs";

const contains = (item: Y.Item, id: Y.ID): boolean =>
  id.client === item.id.client &&
  id.clock >= item.id.clock &&
  id.clock < item.id.clock + item.length;

export const isTextMarker = (item: Y.Item): boolean =>
  item.parent instanceof Y.XmlText &&
  item.content instanceof Y.ContentType &&
  item.content.type instanceof Y.Map &&
  item.content.type.get("__type") !== "linebreak";

export const markerOf = (item: Y.Item): Y.Item | null => {
  if (isTextMarker(item)) return item;
  const owner = item.parent instanceof Y.Map ? item.parent._item : null;
  return owner !== null && isTextMarker(owner) ? owner : null;
};

export function isTextMarkerOccupied(marker: Y.Item): boolean {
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

export const isBlock = (item: Y.Item): boolean =>
  item.content instanceof Y.ContentType && item.content.type instanceof Y.XmlText;

export const blockOf = (item: Y.Item): Y.Item | null => {
  if (isBlock(item)) return item;
  const owner = item.parentSub !== null && item.parent instanceof Y.XmlText ? item.parent._item : null;
  return owner !== null && isBlock(owner) ? owner : null;
};

export function isBlockOccupied(block: Y.Item, undoer: number): boolean {
  const type = (block.content as Y.ContentType).type as Y.XmlText;
  for (let item = type._start; item !== null; item = item.right) {
    if (item.deleted) continue;
    if (item.id.client !== undoer) return true;
    if (isBlock(item) && isBlockOccupied(item, undoer)) return true;
  }
  return false;
}
