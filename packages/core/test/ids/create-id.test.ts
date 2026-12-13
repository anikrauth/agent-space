import { describe, expect, it } from "vitest";
import { createBlockId, isBlockId } from "../../src/ids/create-id";

describe("createBlockId", () => {
  it("matches format", () => {
    const ids = Array.from({ length: 1000 }, () => createBlockId());
    for (const id of ids) expect(id).toMatch(/^b_[A-Za-z0-9]{8}$/);
    expect(new Set(ids).size).toBe(1000);
  });

  it("isBlockId rejects malformed values", () => {
    expect(isBlockId("b_AAAAAAAA")).toBe(true);
    for (const v of ["b_AAAAAAA", "b_AAAAAAAAA", "x_AAAAAAAA", "b_AAAA-AAA", null, 3]) {
      expect(isBlockId(v)).toBe(false);
    }
  });
});
