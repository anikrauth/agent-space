import { defineConfig } from "vitest/config";

const WEBSTORAGE_FLAG = "--no-experimental-webstorage";

export default defineConfig({
  test: {
    environment: "happy-dom",
    setupFiles: ["./test/setup.ts"],
    poolOptions: {
      forks: {
        execArgv: process.allowedNodeEnvironmentFlags.has(WEBSTORAGE_FLAG) ? [WEBSTORAGE_FLAG] : [],
      },
    },
  },
});
