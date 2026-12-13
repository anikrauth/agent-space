import { describe, expect, it } from "vitest";
import { statusFromClose } from "../../src/provider/status";

describe("statusFromClose", () => {
  it.each([4400, 4401, 4403])("maps %i to terminal rejected", (code) => {
    expect(statusFromClose(code)).toEqual({ state: "rejected", code });
  });

  it("maps 4408 (auth timeout) to disconnected so it retries", () => {
    expect(statusFromClose(4408)).toEqual({ state: "disconnected" });
  });

  it("maps 1006 to disconnected", () => {
    expect(statusFromClose(1006)).toEqual({ state: "disconnected" });
  });
});
