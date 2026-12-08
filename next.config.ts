import type { NextConfig } from "next";
import os from "node:os";

function getAllowedLocalDevOrigins(): string[] {
  const origins = new Set<string>(["localhost", "127.0.0.1"]);

  if (process.env.HOST_IP && process.env.HOST_IP !== "0.0.0.0") {
    origins.add(process.env.HOST_IP);
  }

  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const iface of list || []) {
      if (iface.family === "IPv4" && !iface.internal && !iface.address.startsWith("169.254.")) {
        origins.add(iface.address);
      }
    }
  }

  return Array.from(origins);
}

const nextConfig: NextConfig = {
  allowedDevOrigins: getAllowedLocalDevOrigins(),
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
