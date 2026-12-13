export const NODE_TYPE_KEY = "__type";

export const ALLOWED_NODE_TYPES: ReadonlySet<string> = new Set([
  "root",
  "paragraph",
  "text",
  "linebreak",
  "tab",
  "heading",
  "quote",
  "list",
  "listitem",
  "code",
  "link",
  "table",
  "tablerow",
  "tablecell",
  "horizontalrule",
  "image",
]);
