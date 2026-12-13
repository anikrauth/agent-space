const TEST_BUILD = process.env.NEXT_PUBLIC_AGENTSPACE_TEST === "1";
const DEFAULT_URL = process.env.NEXT_PUBLIC_AGENTSPACE_URL ?? "ws://localhost:4100";
const LOOPBACK = /^ws:\/\/(?:localhost|127\.0\.0\.1):\d+\/?$/;

export const resolveServerUrl = (override: string | null) =>
  TEST_BUILD && override !== null && LOOPBACK.test(override) ? override : DEFAULT_URL;
