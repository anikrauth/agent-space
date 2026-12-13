import { memoryAdapter } from "../../src/persistence/memory";
import { runAdapterContract } from "./contract";

runAdapterContract("memory", async () => ({
  adapter: memoryAdapter(),
  cleanup: async () => undefined,
}));
