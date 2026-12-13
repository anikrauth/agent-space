import { describe, expect, it } from "vitest";
import { matchShortcut } from "../../src/toolbar/match-shortcut";

const keydown = (init: KeyboardEventInit) => new KeyboardEvent("keydown", init);

describe("matchShortcut", () => {
  it("matches a letter chord case-insensitively", () => {
    expect(matchShortcut("mod+k", keydown({ key: "K", ctrlKey: true }), false)).toBe(true);
  });

  it("does not throw when the event has no key", () => {
    const event = keydown({ ctrlKey: true });
    Object.defineProperty(event, "key", { value: undefined });
    expect(() => matchShortcut("mod+k", event, false)).not.toThrow();
    expect(matchShortcut("mod+k", event, false)).toBe(false);
  });
});
