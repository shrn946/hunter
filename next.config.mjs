// Plain JavaScript on purpose: the hosting server's older glibc cannot compile a TypeScript config.
import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import("next").NextConfig} */
const config = {
  // Spreadsheets uploaded on the Lead Finder page.
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) },
  // The section used to be called Demos; old bookmarks still work.
  redirects: async () => [{ source: "/demos/:path*", destination: "/leads/:path*", permanent: false }],
};

export default config;
