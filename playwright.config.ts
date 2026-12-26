// End-to-end suite. Run it through `npm run e2e` (scripts/e2e.mjs), which provides the throwaway database; running
// `npx playwright test` directly would start the app against whatever DATABASE_URL is in the shell.
import { defineConfig, devices } from "@playwright/test";
import type { Fixtures } from "./e2e/fixtures";

const PORT = 3200;
// CI tests what visitors get. `next dev` compiles while the tests run, and there its own files were left broken for good.
const PROD = !!process.env.CI;

export default defineConfig<Fixtures>({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    reducedMotion: "reduce",
  },
  // Each project names its browser. The screenshot matrix (e2e/app-shots.spec.ts) has its own project: it launches WebKit
  // and Chrome itself, and a channel set here would be forced onto WebKit too.
  projects: [
    { name: "ar-desktop", testIgnore: /app-shots/, use: { ...devices["Desktop Chrome"], channel: "chrome", loc: "ar" } },
    { name: "en-desktop", testIgnore: /app-shots/, use: { ...devices["Desktop Chrome"], channel: "chrome", loc: "en" } },
    { name: "ar-phone", testIgnore: /app-shots/, use: { ...devices["Pixel 7"], channel: "chrome", loc: "ar" } },
    { name: "en-phone", testIgnore: /app-shots/, use: { ...devices["Pixel 7"], channel: "chrome", loc: "en" } },
    { name: "shots", testMatch: /app-shots.spec.ts/, use: { loc: "ar" } },
  ],
  webServer: {
    command: PROD ? `npx next build && npx next start -p ${PORT}` : `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    timeout: PROD ? 600_000 : 240_000,
    reuseExistingServer: false,
    // A stand-in answers for Ziina, so checkout can be simulated; no real key and no call leaves the machine.
    env: { NODE_ENV: PROD ? "production" : "development", ZIINA_API_KEY: "e2e", NODE_OPTIONS: "--require ./e2e/ziina-stub.cjs" },
    stdout: "ignore",
    stderr: "pipe",
  },
});
