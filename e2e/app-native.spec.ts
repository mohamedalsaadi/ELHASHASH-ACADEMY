// Native touches of the store apps: the More sheet (scrolls, drags closed), the app bar that hides while reading down and
// returns on the way up, and the brand intro that plays once per install. Phone projects only: tablets show the rail.
import { test, expect } from "./fixtures";

const APP_UA = "Mozilla/5.0 (Linux; Android 15; Pixel 7 wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 DhirwaApp/android";

test.describe("store app native touches", () => {
  test.use({ userAgent: APP_UA });
  test.skip(({ isMobile }) => !isMobile, "phone layout only");

  test("the More sheet opens, its list scrolls, and a downward drag closes it", async ({ page, loc, signIn }) => {
    await signIn("admin"); // the admin sheet is the longest, so it must scroll
    await page.goto(`/${loc}/admin`);
    await page.locator(".app-tabs button[aria-haspopup='dialog']").dispatchEvent("click");
    const sheet = page.locator("dialog.app-sheet[open]");
    await expect(sheet).toBeVisible();
    const panel = sheet.locator("> div");
    const { scrollHeight, clientHeight } = await panel.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
    expect(scrollHeight).toBeGreaterThan(clientHeight);
    await panel.evaluate((el) => el.scrollTo({ top: 200 }));
    await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await panel.evaluate((el) => el.scrollTo({ top: 0 }));

    // A finger dragging the sheet down from its top, past the close threshold.
    await panel.evaluate(async (el) => {
      const touch = (y: number) => new Touch({ identifier: 1, target: el, clientX: 100, clientY: y });
      const fire = (type: string, y: number) =>
        el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" ? [] : [touch(y)], changedTouches: [touch(y)] }));
      fire("touchstart", 300);
      for (let y = 310; y <= 700; y += 30) {
        fire("touchmove", y);
        await new Promise((r) => setTimeout(r, 16));
      }
      fire("touchend", 700);
    });
    await expect(page.locator("dialog.app-sheet[open]")).toHaveCount(0);
  });

  test("the app bar hides while scrolling down and comes back on scrolling up", async ({ page, loc, signIn }) => {
    await signIn("admin");
    await page.goto(`/${loc}/admin`);
    const bar = page.locator(".app-bar");
    await expect(bar).not.toHaveAttribute("data-hidden");
    await page.mouse.wheel(0, 600);
    await expect(bar).toHaveAttribute("data-hidden", "true");
    await page.mouse.wheel(0, -200);
    await expect(bar).not.toHaveAttribute("data-hidden");
  });

  test("the intro plays on the first launch only", async ({ browser, loc }) => {
    // A fresh context with motion allowed: the guard never plays under reduced motion.
    const ctx = await browser.newContext({ userAgent: APP_UA, reducedMotion: "no-preference", viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`/${loc}`);
    await expect(page.locator("html")).toHaveAttribute("data-intro", /play|run|skip/);
    await expect(page.locator("main h1")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("html")).not.toHaveAttribute("data-intro", /.+/, { timeout: 10_000 });
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-intro", /.+/);
    await ctx.close();
  });
});
