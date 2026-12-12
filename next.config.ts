import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // model dan tekstur disimpan browser sehari, supaya kunjungan berikutnya tidak mengunduh ulang (hanya produksi)
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    const value = "public, max-age=86400, stale-while-revalidate=604800";
    return ["models", "textures", "stills", "brand"].map((dir) => ({ source: `/${dir}/:path*`, headers: [{ key: "Cache-Control", value }] }));
  },
  partialPrefetching: true,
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
