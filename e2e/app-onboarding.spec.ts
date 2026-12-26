// The apps' welcome for anyone signed out ("the climb"): three pages the visitor moves by swipe, Next or the dots,
// never by itself; Create account and Sign in on every page; the scene reaches the peak on the last page; nothing
// overflows from a small phone to an open fold and a tablet; reduced motion holds the landscape still.
import { test, expect, steady } from "./fixtures";

const APP_UA = "Mozilla/5.0 (Linux; Android 15; Pixel 7 wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 DhirwaApp/android";

test.describe("the apps' welcome", () => {
  test.use({ userAgent: APP_UA });

  test("three pages by Next, dots and swipe, both buttons on every page, the peak on the last", async ({ page, loc }) => {
    await page.goto(`/${loc}?intro=off`);
    const pages = page.locator(".onboard-page");
    await expect(pages).toHaveCount(3);
    const active = page.locator(".onboard-page[data-active]");
    const n = (i: number) => (loc === "ar" ? `${i} من 3` : `${i} of 3`);
    await expect(active).toHaveAttribute("aria-label", n(1));

    const ctas = async () => {
      await expect(page.locator('.onboard a[href$="/signup"]')).toBeVisible();
      await expect(page.locator('.onboard a[href$="/signin"]')).toBeVisible();
    };
    await ctas();

    await page.getByRole("button", { name: loc === "ar" ? "التالي" : "Next", exact: true }).click();
    await expect(active).toHaveAttribute("aria-label", n(2));
    await ctas();

    // A swipe is a native scroll of the track; RTL scrolls toward negative scrollLeft.
    await page.locator(".onboard-track").evaluate((t, rtl) => t.scrollTo({ left: (rtl ? -2 : 2) * t.clientWidth, behavior: "instant" }), loc === "ar");
    await expect(active).toHaveAttribute("aria-label", n(3));
    await expect(page.locator(".onboard")).toHaveAttribute("data-peak", "");
    await ctas();

    await page.locator(".onboard-dot").first().click();
    await expect(active).toHaveAttribute("aria-label", n(1));
    await expect(page.locator(".onboard-dot").first()).toHaveAttribute("aria-current", "step");
  });

  for (const size of [
    { width: 320, height: 568 },
    { width: 360, height: 740 },
    { width: 724, height: 784 },
    { width: 1024, height: 768 },
  ]) {
    test(`fits at ${size.width}x${size.height}: no sideways overflow, button labels whole`, async ({ page, loc }) => {
      await page.setViewportSize(size);
      await page.goto(`/${loc}?intro=off`);
      await expect(page.locator(".onboard")).toBeVisible();
      const m = await page.evaluate(() => ({
        // The page box, not clientWidth: on desktop `scrollbar-gutter: stable` keeps 15px that clientWidth still counts.
        doc: document.documentElement.scrollWidth - document.documentElement.getBoundingClientRect().width,
        clipped: [...document.querySelectorAll<HTMLElement>(".onboard-ctas .btn")].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent),
      }));
      expect(m.doc).toBe(0);
      expect(m.clipped).toEqual([]);
    });
  }

  test("reduced motion: the landscape stands still and every page's content is there", async ({ browser, loc }) => {
    const ctx = await browser.newContext({ userAgent: APP_UA, reducedMotion: "reduce", viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
    const page = await steady(await ctx.newPage());
    await page.goto(`/${loc}`);
    await expect(page.locator(".onboard")).toBeVisible();
    const anim = await page.locator(".ether-drift").first().evaluate((el) => getComputedStyle(el).animationName);
    expect(anim).toBe("none");
    await expect(page.locator(".onboard-page h1")).toBeVisible();
    await expect(page.locator(".onboard-page h2")).toHaveCount(2);
    await ctx.close();
  });

  test("the first-launch intro lands on the welcome's mark and leaves it showing", async ({ browser, loc }) => {
    const ctx = await browser.newContext({ userAgent: APP_UA, reducedMotion: "no-preference", viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
    const page = await steady(await ctx.newPage());
    await page.goto(`/${loc}`);
    await expect(page.locator("html")).not.toHaveAttribute("data-intro", /.+/, { timeout: 10_000 });
    await expect(page.locator("[data-intro-target]")).toHaveCSS("opacity", "1");
    await ctx.close();
  });
});
