// Plain JavaScript on purpose: the hosting server's older glibc cannot compile a TypeScript config.
import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import("next").NextConfig} */
const config = {
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) },
};

export default config;
