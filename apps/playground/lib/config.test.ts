import { afterEach, describe, expect, it, vi } from "vitest";

const load = async (testBuild: boolean) => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_AGENTSPACE_TEST", testBuild ? "1" : "");
  vi.stubEnv("NEXT_PUBLIC_AGENTSPACE_URL", "ws://localhost:4100");
  return (await import("@/lib/config")).resolveServerUrl;
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("resolveServerUrl", () => {
  it.each(["ws://localhost:4101", "ws://127.0.0.1:59123", "ws://localhost:4102/"])(
    "accepts the loopback override %s in a test build",
    async (override) => {
      expect((await load(true))(override)).toBe(override);
    },
  );

  it.each([
    "wss://evil.test",
    "ws://evil.test:4100",
    "ws://localhost.evil.test:4100",
    "ws://localhost:4100@evil.test",
    "ws://localhost",
    "wss://localhost:4100",
    "http://127.0.0.1:4100",
  ])("ignores the override %s", async (override) => {
    expect((await load(true))(override)).toBe("ws://localhost:4100");
  });

  it("ignores any override outside a test build", async () => {
    expect((await load(false))("ws://localhost:4101")).toBe("ws://localhost:4100");
  });
});
