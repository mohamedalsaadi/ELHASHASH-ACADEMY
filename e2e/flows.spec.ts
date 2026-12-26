// Whole flows with more than one person in them: paying and getting the money back, an exam, and a family.
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { courseIdOf, examOf, freshParent, freshStudent, grantCourse, handedIn, parentLinkExists, setParentCode, sql } from "./db";
import { expect, retryDevError, signInAs, test } from "./fixtures";
import { PERSONAS } from "./personas";

const COURSE = "ae-12-math-e2e";
const ZIINA = "e2e/.ziina-state.json";

/** A second person with their own browser, closed after the test. */
const others: BrowserContext[] = [];
test.afterEach(async () => {
  for (const context of others.splice(0)) await context.close();
});
async function another(browser: Browser, loc: string, phone: string) {
  const context = await browser.newContext();
  others.push(context);
  const page = retryDevError(await context.newPage());
  await signInAs(page, loc, phone);
  return page;
}

/** Opens every folded section, where the marking forms are. */
const openAll = (page: Page) => page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));

test.describe("paying through Ziina (e2e/ziina-stub.cjs)", () => {
  const orderOf = async (id: string) => (await sql<{ status: string; gatewayOrderId: string }>(`SELECT status, "gatewayOrderId" FROM "Order" WHERE id = $1`, [id]))[0];
  const openGrants = async (id: string) =>
    (await sql<{ n: number }>(`SELECT count(*)::int AS n FROM "Entitlement" WHERE "orderId" = $1 AND ("endsAt" IS NULL OR "endsAt" > (now() at time zone 'utc'))`, [id]))[0].n;
  const ledgerOf = (id: string) => sql(`SELECT kind, net, "platformFee", "instructorNet" FROM "LedgerEntry" WHERE "orderId" = $1 ORDER BY kind`, [id]);
  const ziina = () => JSON.parse(readFileSync(ZIINA, "utf8")) as { intents: Record<string, object>; refunds: { payment_intent_id: string; amount: number }[] };
  const setIntent = (id: string, patch: object) => {
    const state = ziina();
    state.intents[id] = { ...state.intents[id], ...patch };
    writeFileSync(ZIINA, JSON.stringify(state));
  };

  // The teacher's earnings page lists every sale; leave none behind for the specs that check it.
  test.afterEach(() => sql(`DELETE FROM "LedgerEntry" WHERE "orderId" IN (SELECT id FROM "Order" WHERE gateway = 'ZIINA')`));

  async function checkout(page: Page, loc: string, tag: string) {
    const student = await freshStudent(tag);
    await sql(`UPDATE "User" SET "dateOfBirth" = '2005-01-01', "gradeId" = (SELECT "gradeId" FROM "Course" WHERE slug = $2) WHERE id = $1`, [student.id, COURSE]);
    await signInAs(page, loc, student.phone);
    await page.goto(`/${loc}/courses/${COURSE}`);
    await page.locator('a[href*="/checkout?sku="]').first().click();
    await page.waitForURL(/\/checkout\?sku=/);
    await page.locator("main form button").last().click();
    await page.waitForURL(/checkout\/result\?order=/, { timeout: 60_000 });
    return new URL(page.url()).searchParams.get("order")!;
  }

  test("a paid order opens the course once, only its buyer gets the receipt, and a refund takes it back", async ({ page, loc, request, browser }) => {
    test.setTimeout(240_000);
    const id = await checkout(page, loc, `pay-${loc}`);
    const intent = (await orderOf(id)).gatewayOrderId;
    expect((await orderOf(id)).status).toBe("PENDING");

    setIntent(intent, { status: "completed" });
    const webhook = () => request.post("/api/webhooks/ziina", { data: { payment_intent_id: intent } });
    await Promise.all([webhook(), webhook()]);
    await webhook();
    expect((await orderOf(id)).status).toBe("PAID");
    expect(await openGrants(id)).toBe(1);
    const sale = { kind: "SALE", net: 40_000, platformFee: 12_000, instructorNet: 28_000 };
    expect(await ledgerOf(id)).toEqual([sale]);

    await page.goto(`/${loc}/orders/${id}`);
    await expect(page.locator("main")).toContainText("400");
    const invoice = (await sql<{ id: string }>(`SELECT id FROM "Document" WHERE "orderId" = $1 AND kind = 'INVOICE'`, [id]))[0].id;
    const pdf = `/api/documents/${invoice}/pdf`;
    const mine = await page.request.get(pdf);
    expect((await mine.body()).subarray(0, 4).toString()).toBe("%PDF");
    expect((await request.get(pdf)).status()).toBe(404);
    const stranger = await another(browser, loc, PERSONAS.studentAe2.phone);
    expect((await stranger.request.get(pdf)).status()).toBe(404);

    const admin = await another(browser, loc, PERSONAS.admin.phone);
    await admin.goto(`/${loc}/admin/orders/${id}`);
    await admin.locator(`form:has(input[name="id"][value="${id}"]) button`).first().click();
    await admin.locator("dialog[open] button").last().click();
    await expect.poll(async () => (await orderOf(id)).status).toBe("REFUNDED");
    expect(ziina().refunds.filter((r) => r.payment_intent_id === intent).map((r) => r.amount)).toEqual([40_000]);
    expect(await openGrants(id)).toBe(0);
    expect(await ledgerOf(id)).toEqual([sale, { kind: "REFUND", net: -40_000, platformFee: -12_000, instructorNet: -28_000 }]);

    await webhook();
    expect((await orderOf(id)).status).toBe("REFUNDED");
  });

  test("a failed payment or a wrong amount opens nothing", async ({ page, loc }) => {
    test.setTimeout(180_000);
    const failed = await checkout(page, loc, `fail-${loc}`);
    setIntent((await orderOf(failed)).gatewayOrderId, { status: "failed" });
    await page.reload();
    expect((await orderOf(failed)).status).toBe("FAILED");
    await expect(page.locator('main a[href*="/checkout?sku="]')).toBeVisible();

    await page.context().clearCookies();
    const short = await checkout(page, loc, `short-${loc}`);
    setIntent((await orderOf(short)).gatewayOrderId, { status: "completed", amount: 1 });
    await page.reload();
    expect((await orderOf(short)).status).toBe("PENDING");
    expect((await openGrants(failed)) + (await openGrants(short))).toBe(0);
  });
});

test("private files, exports and jobs refuse a signed-out visitor, and finance exports refuse a teacher", async ({ page, loc, request }) => {
  // A dozen routes compile here for the first time.
  test.setTimeout(240_000);
  const student = (await sql<{ id: string }>(`SELECT id FROM "User" WHERE phone = $1`, [PERSONAS.studentAe.phone]))[0].id;
  for (const path of [`/api/avatars/${student}`, "/api/documents/x/pdf", "/api/documents/statement/x/pdf", "/api/lesson-pages/x/0", "/api/question-media/x/0", "/api/files/submission/x"])
    expect((await request.get(path)).status(), path).toBe(404);
  expect((await request.get("/api/cron/progress")).status()).toBe(401);
  expect((await request.post("/api/push/register", { data: { token: "x".repeat(40), platform: "ANDROID" } })).status()).toBe(401);

  await signInAs(page, loc, PERSONAS.teacherAe.phone);
  for (const path of ["subscribers/export", "finance/tax/export", "finance/tax/pdf", "finance/receipts/export"])
    expect((await page.request.get(`/${loc}/admin/${path}`)).status(), path).toBe(404);
});

test("a written exam answer waits for the teacher, then the student sees the mark", async ({ page, loc, browser }) => {
  test.setTimeout(240_000);
  const courseId = await courseIdOf(COURSE);
  const student = await freshStudent(`exam-${loc}`);
  await grantCourse(student.id, courseId);
  const [paper, item] = [randomUUID(), randomUUID()];
  await sql(`INSERT INTO "QuestionItem" (id, "courseId", kind, prompt, marks, "createdById") SELECT $1, $2, 'WRITTEN', 'Explain', 5, id FROM "User" WHERE phone = $3`, [item, courseId, PERSONAS.teacherAe.phone]);
  await sql(`INSERT INTO "ExamPaper" (id, "courseId", title, "durationMin", "maxAttempts", published, "createdById", "updatedAt") SELECT $1, $2, 'Flow exam', 30, 1, true, id, now() FROM "User" WHERE phone = $3`, [paper, courseId, PERSONAS.teacherAe.phone]);
  await sql(`INSERT INTO "ExamItem" (id, "paperId", "itemId", "order") VALUES ($1, $2, $3, 1)`, [randomUUID(), paper, item]);
  const status = async () => (await sql<{ status: string }>(`SELECT status FROM "ExamAttempt" WHERE "paperId" = $1`, [paper]))[0]?.status;

  await signInAs(page, loc, student.phone);
  await page.goto(`/${loc}/courses/${COURSE}/exams/${paper}`);
  await page.locator("main form button").last().click();
  await page.locator(`textarea[name="text_${item}"]`).fill("Because the slope is the derivative.");
  await page.locator("main form button").last().click();
  await expect.poll(status).toBe("SUBMITTED");

  const teacher = await another(browser, loc, PERSONAS.teacherAe.phone);
  await teacher.goto(`/${loc}/teacher/exams/${paper}`);
  await openAll(teacher);
  await teacher.locator('input[name="marks"]').first().fill("4");
  await teacher.locator('form:has(input[name="marks"]) button').first().click();
  await expect.poll(status).toBe("GRADED");

  await page.goto(`/${loc}/courses/${COURSE}/exams/${paper}`);
  await expect(page.locator("main")).toContainText("4 / 5");
  // One attempt was allowed, so there is no button to sit it again.
  await expect(page.locator('main form:has(input[name="paperId"])')).toHaveCount(0);
});

test("when the exam clock runs out the answers are handed in by themselves", async ({ page, loc }) => {
  const student = await freshStudent(`clock-${loc}`);
  await grantCourse(student.id, await courseIdOf(COURSE));
  await signInAs(page, loc, student.phone);
  await page.goto(`/${loc}/courses/${COURSE}/exams/${await examOf(COURSE)}`);
  await page.locator("main form button").last().click();
  await expect(page.locator('input[type="radio"]').first()).toBeVisible();
  await sql(`UPDATE "ExamAttempt" SET "expiresAt" = (now() at time zone 'utc') + interval '12 seconds' WHERE "userId" = $1`, [student.id]);
  await page.reload();
  await page.getByRole("radio").first().check();
  const attempt = async () => (await sql<{ status: string; answers: number }>(`SELECT a.status, count(x.id)::int AS answers FROM "ExamAttempt" a LEFT JOIN "ExamAnswer" x ON x."attemptId" = a.id WHERE a."userId" = $1 GROUP BY a.id`, [student.id]))[0];
  await expect.poll(attempt, { timeout: 40_000 }).toEqual({ status: "GRADED", answers: 1 });
});

test("the code on a student's account page links a parent, who can add a second child", async ({ page, loc, browser }) => {
  test.setTimeout(180_000);
  const [first, second, parent] = [await freshStudent(`kid1-${loc}`), await freshStudent(`kid2-${loc}`), await freshParent(`family-${loc}`)];
  await signInAs(page, loc, first.phone);
  await page.goto(`/${loc}/account`);
  await page.locator("form:has(button)").filter({ hasText: loc === "ar" ? /رمز/ : /code/i }).locator("button").first().click();
  const shown = page.locator("main").getByText(/^\s*\d{6}\s*$/).first();
  await expect(shown).toBeVisible();
  const code = (await shown.innerText()).trim();
  await setParentCode(second.id, "123456");

  const family = await another(browser, loc, parent.phone);
  for (const [child, typed] of [[first, code], [second, "123456"]] as const) {
    await family.goto(`/${loc}/parent`);
    const form = family.locator('form:has(input[name="code"])');
    await form.locator('input[name="phone"]').fill(child.phone);
    await form.locator('input[name="code"]').fill(typed);
    await form.locator("button").last().click();
    await expect.poll(() => parentLinkExists(parent.id, child.id)).toBe(true);
  }
});

test("a teacher returns homework with a comment, then marks it, and a refused mark keeps the comment", async ({ page, loc }) => {
  const id = await handedIn((await freshStudent(`grade-${loc}`)).id, await courseIdOf(COURSE), "SUBMITTED");
  const submission = async () => (await sql<{ status: string; score: number | null; feedback: string | null }>(`SELECT status, score, feedback FROM "Submission" WHERE "assignmentId" = $1`, [id]))[0];
  try {
    await signInAs(page, loc, PERSONAS.teacherAe.phone);
    await page.goto(`/${loc}/teacher/assignments/${id}`, { waitUntil: "networkidle" });
    await openAll(page);
    const [comment, score] = [page.locator('textarea[name="feedback"]').first(), page.locator('input[name="score"]').first()];
    await comment.fill("Please redo part two");
    await page.locator('button[value="return"]').first().click();
    await expect.poll(submission).toEqual({ status: "RETURNED", score: null, feedback: "Please redo part two" });

    await page.reload({ waitUntil: "networkidle" });
    await openAll(page);
    await comment.fill("Well done");
    await page.locator('button[value="grade"]').first().click();
    await expect(page.locator('form:has(textarea[name="feedback"]) [role="alert"]')).toBeVisible();
    await expect(comment).toHaveValue("Well done");
    await score.fill("9");
    await page.locator('button[value="grade"]').first().click();
    await expect.poll(submission).toEqual({ status: "GRADED", score: 9, feedback: "Well done" });
  } finally {
    await sql(`DELETE FROM "Assignment" WHERE id = $1`, [id]);
  }
});

test("a student hands in returned homework again, with resubmission switched off", async ({ page, loc }) => {
  const student = await freshStudent(`redo-${loc}`);
  const id = await handedIn(student.id, await courseIdOf(COURSE), "RETURNED");
  try {
    await signInAs(page, loc, student.phone);
    await page.goto(`/${loc}/courses/${COURSE}/assignments/${id}`);
    await page.locator('textarea[name="text"]').fill("My second answer");
    await page.locator('form:has(textarea[name="text"]) button').last().click();
    await expect.poll(async () => (await sql(`SELECT status, text, revision FROM "Submission" WHERE "assignmentId" = $1`, [id]))[0]).toEqual({ status: "SUBMITTED", text: "My second answer", revision: 2 });
  } finally {
    await sql(`DELETE FROM "Assignment" WHERE id = $1`, [id]);
  }
});
