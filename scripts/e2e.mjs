// End-to-end run on a throwaway database: starts a local Postgres in a temp folder, applies the migrations, seeds
// the catalog and the test personas (e2e/seed.ts), runs Playwright on port 3200, then deletes it. Against `next dev`, or a
// production build when CI=1, which is what the CI jobs do.
// It never reads DATABASE_URL from .env.local: the production database is never touched.
// Usage: node scripts/e2e.mjs [playwright args], or node scripts/e2e.mjs --db for the database tests in dbtests/ (vitest).
import EmbeddedPostgres from "embedded-postgres";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import net from "node:net";

const port = 54329;
const dir = mkdtempSync(join(tmpdir(), "dhirwa-e2e-"));
const pg = new EmbeddedPostgres({ databaseDir: join(dir, "data"), user: "e2e", password: "e2e", port, persistent: false,
  initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: () => {} });

const url = `postgresql://e2e:e2e@localhost:${port}/dhirwa_e2e`;
// Every secret a real service would use is blanked, so nothing leaves the machine: no mail, no video rooms, no AI.
const env = {
  ...process.env,
  DATABASE_URL: url,
  AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else-0123456789",
  AUTH_TRUST_HOST: "true",
  APP_URL: "http://localhost:3200",
  SEED_STUDENT_PASSWORD: "e2e-pass-1234",
  // Re-read the user row on every request, so a password reset is observed immediately.
  SESSION_RECHECK_MS: "0",
  RESEND_API_KEY: "", DAILY_API_KEY: "", GEMINI_API_KEY: "", ZIINA_API_KEY: "", CRON_SECRET: "e2e-cron", RESEND_INBOUND_SECRET: "whsec_ZTJlLWluYm91bmQtc2VjcmV0",
  STRIPE_SECRET_KEY: "", STRIPE_WEBHOOK_SECRET: "", VDOCIPHER_API_SECRET: "", BLOB_READ_WRITE_TOKEN: "",
  VERCEL_OIDC_TOKEN: "",
  // A dummy Google client, so the sign-in page renders the button (never clicked) and the store-app spec can see it hidden.
  AUTH_GOOGLE_ID: "e2e-google", AUTH_GOOGLE_SECRET: "e2e-google",
  // The RevenueCat webhook secret, so e2e/store-app.spec.ts can post store events like RevenueCat does.
  REVENUECAT_WEBHOOK_AUTH: "e2e-revenuecat",
  // A dummy public store key: with a stand-in store plugin, the buy button can be pressed in a browser.
  NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY: "e2e-revenuecat-public",
};
const run = (cmd) => execSync(cmd, { stdio: "inherit", env });

// A Postgres left behind by an aborted run holds the port, and embedded-postgres then fails without
// printing anything, so the whole run looks like a silent pass. Say so plainly instead.
const portBusy = () =>
  new Promise((resolve) => {
    const probe = net.connect({ port, host: "127.0.0.1" });
    const done = (busy) => {
      probe.destroy();
      resolve(busy);
    };
    probe.once("connect", () => done(true));
    probe.once("error", () => done(false));
    setTimeout(() => done(false), 500);
  });
if (await portBusy()) {
  console.error(`[e2e] port ${port} is already in use. Stop the leftover Postgres and run again.`);
  process.exit(1);
}

let code = 0;
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("dhirwa_e2e");
  run("npx prisma migrate deploy");
  run("npx tsx prisma/seed.ts");
  run("npx tsx e2e/seed.ts");
  const args = process.argv.slice(2);
  run(args[0] === "--db" ? `npx vitest run --config vitest.db.config.ts ${args.slice(1).join(" ")}` : `npx playwright test ${args.join(" ")}`);
} catch (e) {
  console.error("[e2e] failed:", e?.message ?? e);
  code = typeof e?.status === "number" && e.status !== 0 ? e.status : 1;
} finally {
  await pg.stop().catch(() => {});
  rmSync(dir, { recursive: true, force: true });
}
process.exit(code);
