// Firefox drops the clipboardData passed to the ClipboardEvent constructor, so the event is patched instead.
import type { Page } from "@playwright/test";

type ClipboardAction = { type: "copy" | "paste"; html?: string };

const fire = (page: Page, action: ClipboardAction) =>
  page.evaluate(({ type, html }) => {
    const store = window as unknown as { clipboardStore?: DataTransfer };
    const data = html === undefined && type === "paste" ? store.clipboardStore : new DataTransfer();
    if (html !== undefined) data?.setData("text/html", html);
    const event = new ClipboardEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: data });
    document.querySelector(".as-content")?.dispatchEvent(event);
    if (type === "copy") store.clipboardStore = data;
  }, action);

export const pasteHtml = (page: Page, html: string) => fire(page, { type: "paste", html });

export const copySelection = (page: Page) => fire(page, { type: "copy" });

export const pasteStored = (page: Page) => fire(page, { type: "paste" });

const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

export const pasteImage = (page: Page) =>
  page.evaluate((base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], "dot.png", { type: "image/png" }));
    const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: data });
    document.querySelector(".as-content")?.dispatchEvent(event);
  }, PNG_BASE64);
