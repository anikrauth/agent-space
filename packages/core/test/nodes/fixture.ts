const text = (value: string, format = 0) => ({
  type: "text",
  version: 1,
  text: value,
  format,
  detail: 0,
  mode: "normal",
  style: "",
});

const element = (type: string, children: unknown[], extra: Record<string, unknown> = {}) => ({
  type,
  version: 1,
  children,
  direction: null,
  format: "",
  indent: 0,
  ...extra,
});

const listItem = (value: number, content: string, checked?: boolean) =>
  element("listitem", [text(content)], { value, ...(checked === undefined ? {} : { checked }) });

const cell = (content: string, headerState: number) =>
  element("tablecell", [element("paragraph", [text(content)], { textFormat: 0, textStyle: "" })], {
    headerState,
    colSpan: 1,
    rowSpan: 1,
    backgroundColor: null,
    verticalAlign: undefined,
  });

const list = (listType: string, tag: string, items: unknown[]) =>
  element("list", items, { listType, start: 1, tag });

export const fixture = {
  root: element(
    "root",
    [
      element("paragraph", [text("plain"), text("bold", 1), text("italic", 2)], {
        textFormat: 0,
        textStyle: "",
      }),
      element(
        "paragraph",
        [
          text("strike", 4),
          text("underline", 8),
          text("code", 16),
          text("sub", 32),
          text("sup", 64),
          text("highlight", 128),
        ],
        { textFormat: 4, textStyle: "" },
      ),
      element("heading", [text("Title")], { tag: "h1" }),
      element("quote", [text("quoted")]),
      list("bullet", "ul", [listItem(1, "one"), listItem(2, "two")]),
      list("number", "ol", [listItem(1, "first"), listItem(2, "second")]),
      list("check", "ul", [listItem(1, "todo", false), listItem(2, "done", true)]),
      element("code", [text("const a = 1;")], { language: "ts" }),
      element(
        "table",
        [
          element("tablerow", [cell("h1", 1), cell("h2", 1)], { height: undefined }),
          element("tablerow", [cell("a", 0), cell("b", 0)], { height: undefined }),
        ],
        {},
      ),
      { type: "horizontalrule", version: 1 },
      { type: "image", version: 1, src: "https://x.test/a.png", alt: "A", width: 320 },
    ],
    { direction: null },
  ),
};
