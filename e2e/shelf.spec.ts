import { test, expect } from "./fixtures";
import { sql } from "./db";

/** The UAE Grade 12 page, whose one seeded subject with a course is math. */
const GRADE = `(SELECT g.id FROM "Grade" g JOIN "Country" c ON c.id = g."countryId" WHERE c.code = 'AE' AND g.level = 12 LIMIT 1)`;
const COURSES = `(SELECT id FROM "Course" WHERE "gradeId" = ${GRADE})`;

test("the subject with a course comes first, and says so when nothing in it is on sale", async ({ page, loc }) => {
  const [math] = await sql<{ order: number }>(`SELECT "order" FROM "GradeSubject" WHERE "gradeId" = ${GRADE} AND "subjectId" = (SELECT id FROM "Subject" WHERE slug = 'math')`);
  const setOrder = (n: number) => sql(`UPDATE "GradeSubject" SET "order" = $1 WHERE "gradeId" = ${GRADE} AND "subjectId" = (SELECT id FROM "Subject" WHERE slug = 'math')`, [n]);
  const on = await sql<{ id: string }>(`SELECT id FROM "Sku" WHERE active AND "courseId" IN ${COURSES}`);
  const closed = loc === "ar" ? "غير متاحة للشراء الآن" : "Not on sale right now";
  const first = page.locator('main ul li a[href*="/courses/c/ae/12/"]').first();
  try {
    await setOrder(99);
    await page.goto(`/${loc}/courses/c/ae/12`);
    await expect(first).toHaveAttribute("href", `/${loc}/courses/c/ae/12/math`);
    await expect(first).not.toContainText(closed);

    await sql(`UPDATE "Sku" SET active = false WHERE "courseId" IN ${COURSES}`);
    await page.reload();
    await expect(first).toHaveAttribute("href", `/${loc}/courses/c/ae/12/math`);
    await expect(first).toContainText(closed);
    await page.goto(`/${loc}/courses/c/ae`);
    await expect(page.locator(`main a[href="/${loc}/courses/c/ae/12"]`)).toContainText(closed);
    // The subject page takes the request, and its cards say the same.
    await page.goto(`/${loc}/courses/c/ae/12/math`);
    await expect(page.locator('main a[href*="/courses/"]').filter({ hasText: closed }).first()).toBeVisible();
    await expect(page.locator('main a[href*="/signup"]')).toBeVisible();
  } finally {
    await setOrder(math.order);
    await sql(`UPDATE "Sku" SET active = true WHERE id = ANY($1)`, [on.map((r) => r.id)]);
  }
  await page.reload();
  await expect(page.locator('main a[href*="/signup"]')).toHaveCount(0);
});

test("the home page names the open countries, hides small numbers, and keeps the invite window for people with an account", async ({ page, loc, signIn }) => {
  await sql(`INSERT INTO "PlatformSetting" (id, "referralPopupEnabled", "updatedAt") VALUES ('singleton', true, now()) ON CONFLICT (id) DO UPDATE SET "referralPopupEnabled" = true`);
  try {
    let asked = 0;
    page.on("request", (r) => { if (r.url().includes("/api/referral-ad")) asked++; });
    await page.goto(`/${loc}`);
    await expect(page.locator(".as-hero-copy")).toContainText(loc === "ar" ? "الإمارات" : "UAE");
    await expect(page.locator(".as-hero-copy ul")).toHaveCount(0);
    await page.waitForTimeout(1500); // the window opens 0.6 s after the page
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    expect(asked).toBe(0);
    expect(await (await page.request.get("/api/referral-ad")).json()).toEqual({ enabled: false });

    for (const who of ["studentAe", "parent"] as const) {
      await page.context().clearCookies();
      await signIn(who);
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(`/${loc}`);
      await expect(page.locator("dialog[open]"), who).toContainText(/\/r\//);
      await page.keyboard.press("Escape");
    }
  } finally {
    await sql(`UPDATE "PlatformSetting" SET "referralPopupEnabled" = false`);
  }
});
