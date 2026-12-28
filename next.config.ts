import type { NextConfig } from "next";

// Static export: every page is a plain file, so the service worker can store
// the whole app on the phone and it keeps working without a network.
const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
};

export default nextConfig;
