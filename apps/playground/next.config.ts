import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  env: { NEXT_PUBLIC_AGENTSPACE_TEST: process.env.NEXT_PUBLIC_AGENTSPACE_TEST ?? "" },
};

export default config;
