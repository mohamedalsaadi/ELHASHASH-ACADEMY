import { test, expect, signInAs, steady } from "./fixtures";
import { sql } from "./db";
import { PASSWORD, PERSONAS } from "./personas";

/** A subject UAE Grade 12 teaches that has no course yet, and one of its rows. */
async function emptySubject() {
  const [s] = await sql<{ slug: string; gradeId: string; subjectId: string; nameAr: string; nameEn: string }>(
    `SELECT s.slug, gs."gradeId", gs."subjectId", s."nameAr", s."nameEn" FROM "GradeSubject" gs
       JOIN "Subject" s ON s.id = gs."subjectId" JOIN "Grade" g ON g.id = gs."gradeId" JOIN "Country" c ON c.id = g."countryId"
      WHERE c.code = 'AE' AND g.level = 12 AND NOT EXISTS (SELECT 1 FROM "Course" x WHERE x."gradeId" = g.id AND x."subjectId" = s.id) ORDER BY gs."order" LIMIT 1`,
  );
  return s;
}
const waiting = (s: { gradeId: string; subjectId: string }) =>
  sql<{ userId: string }>(`SELECT "userId" FROM "SubjectInterest" WHERE "gradeId" = $1 AND "subjectId" = $2`, [s.gradeId, s.subjectId]);

test("a visitor asks to be told, makes an account, comes back to the subject, and the admin sees the count", async ({ page, loc }) => {
  const s = await emptySubject();
  await sql(`DELETE FROM "SubjectInterest"`);
  await sql(`DELETE FROM "AuthAttempt" WHERE key LIKE 'signup%'`);
  const path = `/${loc}/courses/c/ae/12/${s.slug}`;

  // The grade page leads to the subject instead of stopping at "soon".
  await page.goto(`/${loc}/courses/c/ae/12`);
  await page.locator(`main a[href="${path}"]`).click();
  await page.waitForURL((u) => u.pathname === path);
  await page.locator('main a[href*="/signup"]').click();
  await page.waitForURL((u) => u.pathname === `/${loc}/signup`);
  await page.fill('input[type="tel"]', `5${String(Date.now()).slice(-8)}`);
  await page.fill('input[name="password"]', PASSWORD);
  await page.locator('form:has(input[name="password"])').locator('button:not([type]), button[type="submit"]').last().click();
  await page.waitForURL((u) => u.pathname.endsWith("/complete-profile"), { timeout: 30_000 });
  await page.fill('input[name="name"]', "E2E Waiting");
  await page.selectOption('select[name="countryId"]', { label: loc === "ar" ? "الإمارات" : "UAE" });
  await page.selectOption('select[name="gradeId"]', { index: 1 });
  await page.fill('input[name="dateOfBirth"]', `${new Date().getFullYear() - 16}-01-01`);
  await page.check('input[name="acceptTerms"]');
  await page.locator('form:has(input[name="acceptTerms"])').locator('button:not([type]), button[type="submit"]').last().click();
  await page.waitForURL((u) => u.pathname === path, { timeout: 30_000 });

  const ask = page.locator('main form:has(input[name="subjectId"]) button');
  await ask.click();
  await expect(ask).toHaveCount(0);
  await expect(page.locator('main p[role="status"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('main p[role="status"]')).toBeVisible();
  expect(await waiting(s)).toHaveLength(1);

  // A second student, then the admin's list: two waiting for this subject.
  await sql(`INSERT INTO "SubjectInterest" ("userId","gradeId","subjectId") SELECT id, $1, $2 FROM "User" WHERE phone = $3`, [s.gradeId, s.subjectId, PERSONAS.studentAe.phone]);
  await page.context().clearCookies();
  await signInAs(page, loc, PERSONAS.admin.phone);
  await page.goto(`/${loc}/admin/subscribers`);
  const row = page.locator('section[aria-labelledby="waiting"] tbody tr');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(loc === "ar" ? s.nameAr : s.nameEn);
  await expect(row.locator("td").last()).toHaveText("2");
});

test("two presses keep one request, and a parent is not offered the button", async ({ page, loc, signIn }) => {
  const s = await emptySubject();
  await sql(`DELETE FROM "SubjectInterest"`);
  const path = `/${loc}/courses/c/ae/12/${s.slug}`;
  await signIn("studentAe2");
  await page.goto(path);
  const second = await steady(await page.context().newPage());
  await second.goto(path);
  for (const p of [page, second]) {
    await p.locator('main form:has(input[name="subjectId"]) button').click();
    await expect(p.locator('main p[role="status"]')).toBeVisible();
  }
  expect(await waiting(s)).toHaveLength(1);
  await second.close();

  await page.context().clearCookies();
  await signIn("parent");
  await page.goto(path);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator('main form:has(input[name="subjectId"])')).toHaveCount(0);
  await expect(page.locator('main a[href*="/signup"]')).toHaveCount(0);
});

test("a course that cannot be bought says so and takes the request", async ({ page, loc, signIn }) => {
  const [c] = await sql<{ id: string; slug: string }>(
    `SELECT c.id, c.slug FROM "Course" c JOIN "Grade" g ON g.id = c."gradeId" JOIN "Country" k ON k.id = g."countryId" WHERE k.code = 'AE' AND c.published AND c."subjectId" IS NOT NULL ORDER BY c.slug LIMIT 1`,
  );
  const on = await sql<{ id: string }>(`SELECT id FROM "Sku" WHERE "courseId" = $1 AND active`, [c.id]);
  await sql(`UPDATE "Sku" SET active = false WHERE "courseId" = $1`, [c.id]);
  try {
    await signIn("studentAe2");
    await page.goto(`/${loc}/courses/${c.slug}`);
    await expect(page.locator('main form:has(input[name="subjectId"]) button')).toBeVisible();
  } finally {
    await sql(`UPDATE "Sku" SET active = true WHERE id = ANY($1)`, [on.map((r) => r.id)]);
  }
});
