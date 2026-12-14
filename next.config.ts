import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Link hrefs only accept existing routes, so typos are type errors (conventions 5.4).
  typedRoutes: true,
};

export default nextConfig;
