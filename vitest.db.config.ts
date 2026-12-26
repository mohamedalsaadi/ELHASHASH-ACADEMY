import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// Tests that need a real Postgres, such as two requests arriving together. scripts/e2e.mjs starts a throwaway one for them.
export default defineConfig({
  resolve: { alias: { "@": resolve(__dirname, "src") } },
  test: { include: ["dbtests/**/*.test.ts"], fileParallelism: false, testTimeout: 30_000 },
});
