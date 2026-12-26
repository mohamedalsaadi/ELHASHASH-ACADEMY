// Screenshot matrix of the store apps: every device class x role x key screen, with the app's user agent, so a design pass
// can be judged on all sizes at once. On demand only: `APP_SHOTS=1 node scripts/e2e.mjs e2e/app-shots.spec.ts --project=ar-phone`.
// Writes PNGs and an index.html contact sheet to app-shots/ (git-ignored).
// Every profile runs in Chrome with the device's size, scale, touch and user agent. Playwright's WebKit on Windows lays pages
// out at the system display scale (a 768px iPad came out 614px wide), so its sizes were wrong; real iOS checks happen on the
// owner's iPhone through TestFlight.
import { chromium, devices, type Browser, type BrowserContextOptions } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { steady, test } from "./fixtures";
import { lessonsOf } from "./db";
import { PASSWORD, PERSONAS, type Persona } from "./personas";

const BASE = "http://localhost:3200";
const OUT = "app-shots";
const UA = { ios: "DhirwaApp/ios", android: "DhirwaApp/android" } as const;

type Device = { name: string; os: keyof typeof UA; use: BrowserContextOptions };
const DEVICES: Device[] = [
  { name: "iphone-se", os: "ios", use: devices["iPhone SE"] },
  { name: "iphone-15-pro-max", os: "ios", use: devices["iPhone 15 Pro Max"] },
  { name: "ipad-mini", os: "ios", use: devices["iPad Mini"] },
  { name: "ipad-pro-11-landscape", os: "ios", use: devices["iPad Pro 11 landscape"] },
  { name: "android-small-360", os: "android", use: { ...devices["Galaxy S9+"], viewport: { width: 360, height: 740 } } },
  { name: "pixel-7", os: "android", use: devices["Pixel 7"] },
  { name: "fold-inner-724", os: "android", use: { ...devices["Pixel 7"], viewport: { width: 724, height: 784 }, deviceScaleFactor: 3 } },
  { name: "android-tablet-landscape", os: "android", use: { ...devices["Pixel 7"], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
];

type Shot = { role: string; screen: string; path: string; sheet?: boolean };
async function shotsFor(): Promise<Shot[]> {
  const { free } = await lessonsOf("eg-12-math");
  return [
    { role: "guest", screen: "welcome", path: "/" },
    { role: "guest", screen: "courses", path: "/courses" },
    { role: "studentAe", screen: "home", path: "/" },
    { role: "studentAe", screen: "more-sheet", path: "/", sheet: true },
    { role: "studentAe", screen: "dashboard", path: "/dashboard" },
    { role: "studentAe", screen: "course", path: "/courses/ae-12-math-e2e" },
    { role: "studentAe", screen: "lesson", path: `/courses/eg-12-math/lessons/${free}` },
    { role: "studentAe", screen: "notifications", path: "/notifications" },
    { role: "studentAe", screen: "account", path: "/account" },
    { role: "parent", screen: "parent", path: "/parent" },
    { role: "teacherAe", screen: "teacher", path: "/teacher" },
    { role: "admin", screen: "admin", path: "/admin" },
  ];
}

test("app screenshot matrix", async ({ loc }) => {
  test.skip(!process.env.APP_SHOTS, "on demand only: set APP_SHOTS=1");
  test.setTimeout(30 * 60_000);
  mkdirSync(OUT, { recursive: true });
  const shots = await shotsFor();
  const chrome = await chromium.launch({ channel: "chrome" });
  const browsers: Record<string, Browser> = { ios: chrome, android: chrome };
  const done: { device: string; screen: string; file: string }[] = [];
  try {
    for (const d of DEVICES) {
      const ua = `${d.use.userAgent ?? ""} ${UA[d.os]}`.trim();
      const byRole = new Map<string, Awaited<ReturnType<Browser["newContext"]>>>();
      for (const s of shots) {
        let ctx = byRole.get(s.role);
        if (!ctx) {
          ctx = await browsers[d.os].newContext({ ...d.use, defaultBrowserType: undefined, userAgent: ua, baseURL: BASE, reducedMotion: "reduce", locale: loc } as BrowserContextOptions);
          byRole.set(s.role, ctx);
          if (s.role !== "guest") {
            const p = await steady(await ctx.newPage());
            await p.goto(`/${loc}/signin?password=1`);
            await p.locator('input[name="login"]').fill(PERSONAS[s.role as Persona].phone);
            await p.locator('input[name="password"]').fill(PASSWORD);
            await p.locator('form button[type="submit"], form button:not([type])').last().click();
            await p.waitForURL((u) => !u.pathname.endsWith("/signin"), { timeout: 30_000 });
            await p.close();
          }
        }
        const page = await steady(await ctx.newPage());
        await page.goto(`/${loc}${s.path}`, { waitUntil: "networkidle" }).catch(() => {});
        if (s.sheet) {
          const more = page.locator(".app-tabs button[aria-haspopup='dialog']");
          if (!(await more.isVisible().catch(() => false))) {
            await page.close();
            continue;
          }
          await more.dispatchEvent("click");
          await page.waitForTimeout(400);
        }
        const file = `${loc}-${d.name}-${s.screen}.png`;
        await page.screenshot({ path: `${OUT}/${file}` });
        done.push({ device: d.name, screen: s.screen, file });
        await page.close();
      }
      for (const c of byRole.values()) await c.close();
    }
  } finally {
    await chrome.close();
  }
  // Contact sheet: one row per screen, one column per device.
  const screens = [...new Set(done.map((x) => x.screen))];
  const rows = screens
    .map((sc) => `<h2>${sc}</h2><div class="row">${done.filter((x) => x.screen === sc).map((x) => `<figure><img src="${x.file}" loading="lazy"><figcaption>${x.device}</figcaption></figure>`).join("")}</div>`)
    .join("\n");
  writeFileSync(`${OUT}/index-${loc}.html`, `<!doctype html><meta charset="utf-8"><title>Dhirwa app shots (${loc})</title><style>body{font:14px system-ui;margin:16px;background:#f4f4f5}h2{margin:24px 0 8px}.row{display:flex;gap:12px;overflow-x:auto;align-items:flex-start}figure{margin:0}img{height:420px;border:1px solid #ccc;border-radius:8px;background:#fff}figcaption{font-size:12px;color:#555}</style><h1>Dhirwa app shots (${loc})</h1>${rows}`);
});
