// The store apps load the site with "DhirwaApp/ios|android" on the User-Agent. Inside them: app chrome instead of the
// website's, the store-tier price and in-app purchase (never the web price or checkout), no Google sign-in.
import { test, expect, signInAs } from "./fixtures";
import { freshStudent, sql } from "./db";
import { PASSWORD } from "./personas";

const APP_UA = "Mozilla/5.0 (Linux; Android 15; Pixel 7 wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 DhirwaApp/android";
const COURSE = "ae-12-math-e2e";
// The seeded course costs 400 AED on the website; in the apps it sells at the AED 499.99 store tier.
const WEB_PRICE = /\b400\b/;
const APP_PRICE = /499\.99/;
const WEBHOOK = { authorization: "e2e-revenuecat" };

test.describe("in the store app", () => {
  test.use({ userAgent: APP_UA });

  test("the catalogue and a course show the app price, never the website's, and no checkout link", async ({ page, loc }) => {
    await page.goto(`/${loc}/courses`);
    await expect(page.locator("main")).toBeVisible();
    // The country tiles name each market's currency ("UAE · AED"): a label, not a price, so only links are checked here.
    await expect(page.locator('a[href*="/checkout"]')).toHaveCount(0);

    await page.goto(`/${loc}/courses/${COURSE}`);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator('a[href*="/checkout"]')).toHaveCount(0);
    // 400 AED on the web x 1.24 = 496, so the store tier AED 499.99; the web price itself never shows.
    await expect(page.locator("main")).toContainText(APP_PRICE);
    await expect(page.locator("main")).not.toContainText(WEB_PRICE);
    await expect(page.locator("[data-app-buy] button").first()).toBeVisible();
  });

  test("signed in, the app price and a buy button, no checkout link", async ({ page, loc, signIn }) => {
    await signIn("studentAe2");
    await page.goto(`/${loc}/courses/${COURSE}`);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator('a[href*="/checkout"]')).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(WEB_PRICE);
    await expect(page.locator("[data-app-buy] button").first()).toBeVisible();
  });

  test("a purchase that fails says why, and is logged with the phone's payment state", async ({ page, loc, signIn }) => {
    await page.addInitScript(() => {
      navigator.sendBeacon = () => false; // the log then goes through fetch, which the test can read
      const Purchases = {
        isConfigured: async () => ({ isConfigured: false }),
        configure: async () => {},
        setAttributes: async () => {},
        getProducts: async () => ({ products: [{ identifier: "p" }] }),
        purchaseStoreProduct: async () => {
          throw Object.assign(new Error("Purchase was cancelled."), { data: { underlyingErrorMessage: "sandbox said no" } });
        },
        canMakePayments: async () => ({ canMakePayments: true }),
        getStorefront: async () => ({ countryCode: "ARE" }),
      };
      Object.assign(window, { Capacitor: { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { Purchases } } });
    });
    const logged: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/log")) logged.push((r.postDataJSON() as { message: string }).message);
    });
    let answer: { status: number; json: object } = { status: 429, json: { error: "rate_limited" } };
    await page.route("**/api/app-purchase", (route) => route.fulfill(answer));

    await signIn("studentAe2");
    await page.goto(`/${loc}/courses/${COURSE}`);
    const buy = page.locator("#packages [data-app-buy] button").first();
    const status = page.locator("#packages p[role=status]").first();
    await buy.click();
    await expect(status).toContainText(loc === "ar" ? "محاولات كثيرة" : "Too many tries");
    await expect.poll(() => logged.join("\n")).toContain("refused 429 rate_limited");

    answer = { status: 200, json: { orderId: "o", productId: "p", appUserId: "u" } };
    await buy.click();
    await expect(status).toContainText(loc === "ar" ? "لم يكتمل الشراء" : "did not go through");
    await expect.poll(() => logged.join("\n")).toContain("can=true store=ARE | sandbox said no");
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

  test("an under-13 student cannot sign in inside the app", async ({ page, loc }) => {
    const child = await freshStudent(`app-child-${loc}-${test.info().project.name}`);
    await sql(`UPDATE "User" SET "dateOfBirth" = '2016-01-01' WHERE id = $1`, [child.id]);
    await page.goto(`/${loc}/signin?password=1`);
    await page.locator('input[name="login"]').fill(child.phone);
    await page.locator('input[name="password"]').fill(PASSWORD);
    await page.locator('form button[type="submit"], form button:not([type])').last().click();
    await page.waitForURL((u) => u.searchParams.get("error") === "child_age");
    await expect(page.locator("#signin-error")).toContainText(loc === "ar" ? "أقل من 13 عامًا" : "student under 13");
  });

  test("the FAQ does not name the website's way to pay", async ({ page }) => {
    await page.goto("/en/faq");
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/Ziina|payment methods|Add to Home Screen/);
  });

  test("the account deletion page renders inside the app", async ({ page, loc }) => {
    await page.goto(`/${loc}/delete-account`);
    await expect(page.locator("main h1")).toHaveText(loc === "ar" ? "حذف الحساب" : "Delete your account");
    await expect(page.locator('main a[href$="/account"]').first()).toBeVisible();
  });

  test("signed out, the app opens on its welcome screen, with no website header or footer", async ({ page, loc }) => {
    await page.goto(`/${loc}`);
    await expect(page.locator("main h1")).toHaveText(loc === "ar" ? "ذروة، دروسك في جيبك" : "Dhirwa, your lessons in your pocket");
    await expect(page.locator('main a[href$="/signup"]')).toBeVisible();
    await expect(page.locator(".site-header")).toHaveCount(0);
    await expect(page.locator("footer")).toHaveCount(0);
    // The welcome ("the climb") is full screen: the app bar steps aside there.
    await expect(page.locator(".onboard")).toBeVisible();
    await expect(page.locator(".app-bar")).toBeHidden();
  });

  test("signed in, app chrome: tabs on a phone or the rail on a wider screen, back on inner screens, help in More", async ({ page, loc, signIn }) => {
    await signIn("studentAe2");
    await page.goto(`/${loc}/dashboard`);
    await expect(page.locator(".site-header")).toHaveCount(0);
    await expect(page.locator("footer")).toHaveCount(0);
    const phone = (page.viewportSize()?.width ?? 0) < 768;
    if (phone) {
      // Four destinations and "More".
      await expect(page.locator(".app-tabs li")).toHaveCount(5);
      // dispatchEvent: the dev server's corner badge can sit over the tab bar.
      await page.locator(".app-tabs button[aria-haspopup='dialog']").dispatchEvent("click");
      await expect(page.locator("dialog.app-sheet[open] a[href$='/delete-account']")).toBeVisible();
      await page.keyboard.press("Escape");
    } else {
      await expect(page.locator(".app-rail")).toBeVisible();
    }
    // An inner screen has a back button that returns to where you were.
    await page.goto(`/${loc}/courses/${COURSE}`);
    const back = page.locator(".app-bar button").first();
    await expect(back).toBeVisible();
    await back.click();
    await page.waitForURL((u) => u.pathname.endsWith("/dashboard"));
  });

  test("a wide foldable (724 px, unfolded) gets the rail with the names, not the stretched tabs", async ({ page, loc, signIn }) => {
    await signIn("studentAe2");
    await page.setViewportSize({ width: 724, height: 784 });
    await page.goto(`/${loc}/dashboard`);
    await expect(page.locator(".app-rail")).toBeVisible();
    await expect(page.locator(".app-tabs")).toBeHidden();
    // Names show by default: the labels are not clipped to nothing.
    const label = page.locator(".app-rail .rail-label").first();
    await expect(label).toBeVisible();
    expect((await label.boundingBox())?.width ?? 0).toBeGreaterThan(20);
  });

  test("an in-app purchase: the webhook opens the course with the split after the store's cut, a refund takes it back", async ({ page, loc }) => {
    const student = await freshStudent("app-buyer");
    await sql(
      `UPDATE "User" SET "gradeId" = (SELECT "gradeId" FROM "Course" WHERE slug = $2), "dateOfBirth" = '2008-01-01' WHERE id = $1`,
      [student.id, COURSE],
    );
    await signInAs(page, loc, student.phone);
    const [sku] = await sql<{ id: string }>(
      `SELECT s.id FROM "Sku" s JOIN "Course" c ON c.id = s."courseId" WHERE c.slug = $1 AND s.active AND s."lessonId" IS NULL AND s."liveSessionId" IS NULL ORDER BY s.price DESC LIMIT 1`,
      [COURSE],
    );

    // The website's checkout API stays closed in the app; the in-app one gives the store product to buy.
    const intent = await page.request.post("/api/app-purchase", { headers: { "user-agent": APP_UA }, data: { skuId: sku.id } });
    expect(intent.status()).toBe(200);
    const { orderId, productId, appUserId } = (await intent.json()) as { orderId: string; productId: string; appUserId: string };
    expect(appUserId).toBe(student.id);
    expect(productId).toMatch(/^dhirwa_tier_\d+$/);

    // RevenueCat reports the purchase: 5% VAT and the 15% fee kept by the store.
    const event = (over: Record<string, unknown>) => ({ event: { app_user_id: student.id, store: "PLAY_STORE", environment: "PRODUCTION", transaction_id: `GPA.${orderId}`, ...over } });
    const bought = await page.request.post("/api/webhooks/revenuecat", {
      headers: WEBHOOK,
      data: event({ id: `buy-${orderId}`, type: "NON_RENEWING_PURCHASE", product_id: productId, tax_percentage: 0.05 / 1.05, commission_percentage: 0.15, subscriber_attributes: { dhirwa_order: { value: orderId } } }),
    });
    expect(await bought.json()).toMatchObject({ ok: true, result: "granted" });

    const [order] = await sql<{ status: string; total: number; gatewayFee: number }>(`SELECT status, total, "gatewayFee" FROM "Order" WHERE id = $1`, [orderId]);
    expect(order.status).toBe("PAID");
    const [sale] = await sql<{ net: number; platformFee: number; instructorNet: number; vat: number }>(
      `SELECT net, "platformFee", "instructorNet", vat FROM "LedgerEntry" WHERE "orderId" = $1 AND kind = 'SALE'`,
      [orderId],
    );
    expect(sale.vat).toBe(0);
    expect(sale.net).toBe(order.total - order.gatewayFee);
    expect(sale.platformFee + sale.instructorNet).toBe(sale.net);
    expect(Math.round((sale.platformFee * 100) / sale.net)).toBe(30);
    const status = await page.request.get(`/api/app-purchase?order=${orderId}`);
    expect(await status.json()).toEqual({ status: "PAID" });

    // A replay changes nothing; a refund from the store ends the access and reverses the money.
    const again = await page.request.post("/api/webhooks/revenuecat", { headers: WEBHOOK, data: event({ id: `buy-${orderId}`, type: "NON_RENEWING_PURCHASE", product_id: productId, subscriber_attributes: { dhirwa_order: { value: orderId } } }) });
    expect((await again.json()).result).toBe("replay");
    const refunded = await page.request.post("/api/webhooks/revenuecat", { headers: WEBHOOK, data: event({ id: `refund-${orderId}`, type: "CANCELLATION", cancel_reason: "CUSTOMER_SUPPORT" }) });
    expect((await refunded.json()).result).toBe("revoked");
    const [after] = await sql<{ status: string }>(`SELECT status FROM "Order" WHERE id = $1`, [orderId]);
    expect(after.status).toBe("REFUNDED");
    const [access] = await sql<{ open: number }>(`SELECT count(*)::int AS open FROM "Entitlement" WHERE "orderId" = $1 AND ("endsAt" IS NULL OR "endsAt" > now())`, [orderId]);
    expect(access.open).toBe(0);
  });

  test("the webhook refuses a wrong secret, and in-app purchase is for the apps only", async ({ page }) => {
    const res = await page.request.post("/api/webhooks/revenuecat", { headers: { authorization: "wrong" }, data: { event: { id: "x", type: "TEST", app_user_id: "x" } } });
    expect(res.status()).toBe(401);
  });
});

test("the in-app purchase API refuses the website", async ({ page }) => {
  const res = await page.request.post("/api/app-purchase", { data: { skuId: "x" } });
  expect(res.status()).toBe(403);
  expect(await res.json()).toEqual({ error: "app_only" });
});

test("on the website the course still shows its price and checkout link", async ({ page, loc }) => {
  await page.goto(`/${loc}/courses/${COURSE}`);
  await expect(page.locator('a[href*="/checkout?sku="]').first()).toBeVisible();
  await expect(page.locator("main")).toContainText(/400/);
  // The e2e run configures a dummy Google client, so the app test above proves the button is hidden, not just absent.
  await page.goto(`/${loc}/signin?password=1`);
  await expect(page.locator('input[name="provider"]').first()).toBeAttached();
});
