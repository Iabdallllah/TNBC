import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { execSync } from "node:child_process";

function git(command: string, fallback: string): string {
  try {
    return execSync(command, { encoding: "utf8" }).trim() || fallback;
  } catch {
    return fallback;
  }
}

const commit = git("git rev-parse --short HEAD", "TBD");
const tag = git("git describe --tags --always", commit);
const sourceDateEpoch = process.env.SOURCE_DATE_EPOCH;
const timestamp = sourceDateEpoch
  ? new Date(Number(sourceDateEpoch) * 1000)
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z")
  : new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __GIT_COMMIT__: JSON.stringify(commit),
    __GIT_TAG__: JSON.stringify(tag),
    __BUILD_TIMESTAMP_UTC__: JSON.stringify(timestamp),
  },
  test: {
    environment: "jsdom",
    globals: true,
    css: true,
    setupFiles: ["./src/__tests__/setup.ts"],
  },
});
