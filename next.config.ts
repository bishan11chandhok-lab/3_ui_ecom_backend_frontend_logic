import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/admin",
  allowedDevOrigins: ["192.168.29.239", "localhost", "127.0.0.1"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
