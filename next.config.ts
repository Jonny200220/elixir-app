import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // LAN address used to open the dev server from a phone. Dev only; update it if the IP changes.
  allowedDevOrigins: ["192.168.1.119"],
  async redirects() {
    return [{ source: "/", destination: "/agenda", permanent: false }]
  },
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
