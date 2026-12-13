import { describe, expect, it } from "vitest";
import { statusFromClose } from "../../src/provider/status";

describe("statusFromClose", () => {
  it("maps 4401 to rejected", () => {
    expect(statusFromClose(4401)).toEqual({ state: "rejected", code: 4401 });
  });

  it("maps 1006 to disconnected", () => {
    expect(statusFromClose(1006)).toEqual({ state: "disconnected" });
  });
});
