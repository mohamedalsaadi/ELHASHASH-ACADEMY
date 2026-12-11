// A teacher prices a package from the price ladder: every step sells at one exact store price in the apps.
import { test, expect } from "./fixtures";
import { courseIdOf, sql } from "./db";

const SLUG = "ae-12-math-e2e";
const SEMESTER = `"accessType" = 'SEMESTER'`;

test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  await sql(`UPDATE "Sku" SET price = 40000 WHERE "courseId" = (SELECT id FROM "Course" WHERE slug = $1) AND ${SEMESTER}`, [SLUG]);
});

test("a teacher picks the package price from the list and sees the app price; no free typing", async ({ page, signIn, loc }) => {
  await signIn("teacherAe");
  await page.goto(`/${loc}/admin/courses/${await courseIdOf(SLUG)}`);

  const form = page.locator("form").filter({ has: page.locator('select option[value="104"]') }).first();
  const select = form.locator("select").first();
  // The package already costs AED 400, which is not a step: it stays selectable, and no free-typing box appears.
  await expect(select.locator('option[value="400"]')).toHaveCount(1);
  await expect(form.locator('input[type="number"][aria-label]')).toHaveCount(0);

  await select.selectOption("104");
  await expect(form).toContainText("129.99");
  await form.locator('button[type="submit"], button:not([type])').last().click();

  await expect
    .poll(async () => (await sql<{ price: number }>(`SELECT price FROM "Sku" WHERE "courseId" = $1 AND ${SEMESTER}`, [await courseIdOf(SLUG)]))[0].price)
    .toBe(10_400);
});

test("a forged off-list price from a teacher is refused by the server", async ({ page, signIn, loc }) => {
  await signIn("teacherAe");
  await page.goto(`/${loc}/admin/courses/${await courseIdOf(SLUG)}`);
  const form = page.locator("form").filter({ has: page.locator('select option[value="104"]') }).first();
  await form.locator('input[name="price"]').evaluate((el) => ((el as HTMLInputElement).value = "25"));
  await form.locator('button[type="submit"], button:not([type])').last().click();
  await page.waitForTimeout(2500);
  const rows = await sql<{ price: number }>(`SELECT price FROM "Sku" WHERE "courseId" = $1 AND ${SEMESTER}`, [await courseIdOf(SLUG)]);
  expect(rows[0].price).toBe(10_400);
});

test("the admin can still type any amount", async ({ page, signIn, loc }) => {
  await signIn("admin");
  await page.goto(`/${loc}/admin/courses/${await courseIdOf(SLUG)}`);
  const form = page.locator("form").filter({ has: page.locator('select option[value="custom"]') }).first();
  await form.locator("select").first().selectOption("custom");
  await expect(form.locator('input[type="number"][aria-label]').first()).toBeVisible();
});
