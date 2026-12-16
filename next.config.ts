import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep human-owned repository instructions unchanged when Next.js starts.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
