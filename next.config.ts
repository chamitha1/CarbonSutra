import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // This repo uses CLAUDE.md; stop `next dev` from generating AGENTS.md.
  agentRules: false,
  // firebase-admin is already external by default; ADK is added in ticket B3.
  serverExternalPackages: ["@google/adk"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
