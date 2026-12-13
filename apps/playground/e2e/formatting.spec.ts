import { MOD, selectAll, typeText } from "./helpers/doc";
import { bothSee, chooseBlock, openPair, tool } from "./helpers/pair";
import { expect, test } from "./fixtures/test";

const TEXT_FORMATS = [
  { label: "Bold", selector: ".as-text-bold", shortcut: "b" },
  { label: "Italic", selector: ".as-text-italic", shortcut: "i" },
  { label: "Underline", selector: ".as-text-underline", shortcut: "u" },
  { label: "Strikethrough", selector: ".as-text-strikethrough" },
  { label: "Inline code", selector: ".as-text-code" },
  { label: "Highlight", selector: ".as-text-highlight" },
];

const BLOCKS = [
  { label: "Heading 1", selector: "h1.as-h1", shortcut: "Alt+1" },
  { label: "Heading 2", selector: "h2.as-h2", shortcut: "Alt+2" },
  { label: "Heading 3", selector: "h3.as-h3", shortcut: "Alt+3" },
  { label: "Bulleted list", selector: "ul.as-ul > li", shortcut: "Shift+8" },
  { label: "Numbered list", selector: "ol.as-ol > li", shortcut: "Shift+7" },
  { label: "Check list", selector: "ul.as-checklist > li", shortcut: "Shift+9" },
  { label: "Quote", selector: "blockquote.as-quote" },
  { label: "Code block", selector: "code.as-code" },
];

for (const { label, selector, shortcut } of TEXT_FORMATS) {
  test(`toolbar ${label} reaches both users`, async ({ open }) => {
    const pair = await openPair(open, "fmt-text");
    await typeText(pair.ana, "word");
    await selectAll(pair.ana);

    await tool(pair.ana, label).click();

    await expect(tool(pair.ana, label)).toHaveAttribute("aria-pressed", "true");
    await bothSee(pair, (root) => root.locator(selector), "word");
    if (!shortcut) return;
    await tool(pair.ana, label).click();
    await expect(pair.ben.locator(`.as-content ${selector}`)).toHaveCount(0);
    await pair.ana.keyboard.press(`${MOD}+${shortcut}`);
    await bothSee(pair, (root) => root.locator(selector), "word");
  });
}

for (const { label, selector, shortcut } of BLOCKS) {
  test(`block menu ${label} reaches both users`, async ({ open }) => {
    const pair = await openPair(open, "fmt-block");
    await typeText(pair.ana, "item");

    await chooseBlock(pair.ana, label);

    await bothSee(pair, (root) => root.locator(selector), "item");
    if (!shortcut) return;
    await chooseBlock(pair.ana, "Paragraph");
    await expect(pair.ana.locator(`.as-content ${selector}`)).toHaveCount(0);
    await pair.ana.keyboard.press(`${MOD}+${shortcut}`);
    await bothSee(pair, (root) => root.locator(selector), "item");
  });
}

test("markdown shortcuts create a heading and a bullet list", async ({ open }) => {
  const pair = await openPair(open, "fmt-md");

  await typeText(pair.ana, "# Title");
  await pair.ana.keyboard.press("Enter");
  await pair.ana.keyboard.type("- first");

  await bothSee(pair, (root) => root.locator("h1.as-h1"), "Title");
  await bothSee(pair, (root) => root.locator("ul.as-ul > li"), "first");
});
