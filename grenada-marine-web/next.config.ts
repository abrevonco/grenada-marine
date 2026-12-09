import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Native/WASM dependencies of the chatbot engine load at runtime, unbundled.
  serverExternalPackages: ["pg", "@electric-sql/pglite", "@electric-sql/pglite-pgvector", "unpdf", "mammoth"],
  partialPrefetching: true,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
  },
  // Preserve links to pages on the previous WordPress site.
  async redirects() {
    return [
      { source: "/contact-us", destination: "/plan-your-visit", permanent: true },
      { source: "/contacts", destination: "/plan-your-visit", permanent: true },
      { source: "/terms-and-conditions", destination: "/terms", permanent: true },
      { source: "/project-boats", destination: "/boats-for-sale#project", permanent: true },
      { source: "/homepage-3", destination: "/", permanent: true },
    ];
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
