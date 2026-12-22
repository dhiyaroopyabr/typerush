import type { NextConfig } from "next";
// Keep the dev server's hot-reload artifacts separate from production builds.
// This avoids missing chunk errors when a dev server overlaps a prior build.
const nextConfig: NextConfig = {
  devIndicators: false,
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next"
};
export default nextConfig;
