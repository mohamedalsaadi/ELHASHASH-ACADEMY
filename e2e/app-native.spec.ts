// Native touches of the store apps: the More sheet (scrolls, drags closed), the app bar that hides while reading down and
// returns on the way up, and the brand intro that plays once per install. Phone projects only: tablets show the rail.
import { test, expect, steady } from "./fixtures";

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

  test("the rail, the tab bar and the More sheet list the same destinations in the same order", async ({ page, loc, signIn }) => {
    for (const who of ["admin", "studentAe", "teacherAe"] as const) {
      await signIn(who);
      await page.goto(`/${loc}${who === "admin" ? "/admin" : who === "teacherAe" ? "/teacher" : "/"}`);
      const hrefs = (sel: string) => page.locator(sel).evaluateAll((els) => els.map((e) => e.getAttribute("href")));
      const phone = [...(await hrefs(".app-tabs ul a[href]")), ...(await hrefs("dialog.app-sheet section a[href]"))];
      const rail = await hrefs(".app-rail nav a[href]");
      expect(rail, who).toEqual(phone);
      expect(rail.length).toBeGreaterThan(6);
    }
  });

  test("opening the fold with the More sheet open closes it and leaves the page usable", async ({ page, loc, signIn }) => {
    await signIn("studentAe");
    await page.goto(`/${loc}`);
    await page.locator('.app-tabs button[aria-haspopup="dialog"]').dispatchEvent("click");
    await expect(page.locator("dialog.app-sheet[open]")).toBeVisible();
    await page.setViewportSize({ width: 724, height: 784 });
    await expect(page.locator("dialog.app-sheet[open]")).toHaveCount(0);
    // The page is not inert: a rail link can be clicked and navigates.
    await page.locator('.app-rail a[href$="/courses"]').click();
    await expect(page).toHaveURL(/\/courses/);
    // And back to the single screen: the tabs are there again.
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(page.locator(".app-tabs")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  });

  test("the app bar comes back when the window turns into a rail layout", async ({ page, loc, signIn }) => {
    await signIn("admin");
    await page.goto(`/${loc}/admin`);
    const bar = page.locator(".app-bar");
    await page.mouse.wheel(0, 700);
    await expect(bar).toHaveAttribute("data-hidden", "true");
    await page.setViewportSize({ width: 724, height: 784 });
    await expect(bar).not.toHaveAttribute("data-hidden");
    expect(await bar.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  });

  test("scrolling inside the side menu never scrolls the page behind it", async ({ page, loc, signIn }) => {
    await signIn("admin");
    await page.setViewportSize({ width: 724, height: 520 });
    await page.goto(`/${loc}/admin`);
    const rail = page.locator(".app-rail");
    await expect(rail).toBeVisible();
    const box = (await rail.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 600);
    // The menu list scrolled itself to its end; the page stayed where it was.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // Over the footer buttons (not a scroll area) the page must stay put as well.
    const foot = (await rail.locator("form").last().boundingBox())!;
    await page.mouse.move(foot.x + foot.width / 2, foot.y + foot.height / 2);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 600);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("the intro plays on the first launch only", async ({ browser, loc }) => {
    // A fresh context with motion allowed: the guard never plays under reduced motion.
    const ctx = await browser.newContext({ userAgent: APP_UA, reducedMotion: "no-preference", viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
    const page = await steady(await ctx.newPage());
    await page.goto(`/${loc}`);
    await expect(page.locator("html")).toHaveAttribute("data-intro", /play|run|skip/);
    await expect(page.locator("main h1")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("html")).not.toHaveAttribute("data-intro", /.+/, { timeout: 10_000 });
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-intro", /.+/);
    await ctx.close();
  });
});
