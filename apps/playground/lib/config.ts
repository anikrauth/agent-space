const TEST_BUILD = process.env.NEXT_PUBLIC_AGENTSPACE_TEST === "1";
const DEFAULT_URL = process.env.NEXT_PUBLIC_AGENTSPACE_URL ?? "ws://localhost:4100";

export const resolveServerUrl = (override: string | null) =>
  TEST_BUILD && override ? override : DEFAULT_URL;
