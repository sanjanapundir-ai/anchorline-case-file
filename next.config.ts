import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every view reads live ledger and Alpaca data on each request, so nothing is prerendered.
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
