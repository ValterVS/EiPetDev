import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  // As instruções do monorepo ficam no AGENTS.md da raiz.
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default config;
