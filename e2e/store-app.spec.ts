// The store apps load the site with "DhirwaApp/ios|android" on the User-Agent and must be learn-only:
// no price, no checkout link, no checkout API, no Google sign-in. The account deletion page is public.
import { test, expect } from "./fixtures";

const APP_UA = "Mozilla/5.0 (Linux; Android 15; Pixel 7 wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 DhirwaApp/android";
const COURSE = "ae-12-math-e2e";
// The seeded course costs 400 AED; any formatted price would carry the number.
const PRICE = /400|AED|د\.إ/;

test.describe("in the store app", () => {
  test.use({ userAgent: APP_UA });

  test("the catalogue and a course show no price and no checkout link", async ({ page, loc }) => {
    await page.goto(`/${loc}/courses`);
    await expect(page.locator("main")).toBeVisible();
    // The country tiles name each market's currency ("UAE · AED"): a label, not a price, so only links are checked here.
    await expect(page.locator('a[href*="/checkout"]')).toHaveCount(0);

    await page.goto(`/${loc}/courses/${COURSE}`);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator('a[href*="/checkout"]')).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(PRICE);
    await expect(page.locator("main")).toContainText(loc === "ar" ? "غير متاح داخل التطبيق" : "not available in the app");
  });

  test("signed in, still no price or checkout link", async ({ page, loc, signIn }) => {
    await signIn("studentAe2");
    await page.goto(`/${loc}/courses/${COURSE}`);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator('a[href*="/checkout"]')).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(PRICE);
  });

  test("checkout sends you back to the course, and the checkout API answers 403", async ({ page, loc }) => {
    await page.goto(`/${loc}/courses/${COURSE}`);
    await page.goto(`/${loc}/checkout?sku=does-not-exist`);
    await page.waitForURL((u) => u.pathname === `/${loc}/courses`);

    const res = await page.request.post("/api/checkout", { headers: { "user-agent": APP_UA }, data: { skuIds: ["x"] } });
    expect(res.status()).toBe(403);
    expect(await res.json()).toEqual({ error: "not_in_app" });
  });

  test("sign-in has no Google or Microsoft button", async ({ page, loc }) => {
    await page.goto(`/${loc}/signin?password=1`);
    await expect(page.locator('input[name="login"]')).toBeVisible();
    await expect(page.locator('input[name="provider"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: /google|microsoft/i })).toHaveCount(0);
  });

  test("the account deletion page renders and the footer links to it", async ({ page, loc }) => {
    await page.goto(`/${loc}/delete-account`);
    await expect(page.locator("main h1")).toHaveText(loc === "ar" ? "حذف الحساب" : "Delete your account");
    await expect(page.locator('main a[href$="/account"]').first()).toBeVisible();
    await expect(page.locator('footer a[href$="/delete-account"]')).toHaveCount(1);
    await expect(page.locator('footer a[href$="/refund"]')).toHaveCount(0);
  });
});

test("on the website the course still shows its price and checkout link", async ({ page, loc }) => {
  await page.goto(`/${loc}/courses/${COURSE}`);
  await expect(page.locator('a[href*="/checkout?sku="]').first()).toBeVisible();
  await expect(page.locator("main")).toContainText(/400/);
});
