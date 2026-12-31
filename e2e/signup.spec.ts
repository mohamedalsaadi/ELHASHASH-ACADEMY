import { test, expect, signInAs, steady } from "./fixtures";
import { freshStudent, sql } from "./db";
import { PASSWORD } from "./personas";
import { PRIVACY_VERSION } from "../src/lib/legal";
import type { Page } from "@playwright/test";

// Sign-up is two steps: an account with a phone or an email, then the details, and nothing else opens until they are given.
// The age rules live in the second step: no student account under 13, and a guardian's consent record for a teen below their
// country's guardian age (GUARDIAN_AGE in src/lib/age.ts: Egypt 15, UAE 13).

type Consent = {
  source: string;
  guardianName: string;
  guardianEmail: string | null;
  parentId: string | null;
  rulesVersion: string;
  verifiedAt: string | null;
};

/** 1 January of (this year - age): exactly `age` years old on any day of the year. */
const born = (age: number) => `${new Date().getFullYear() - age}-01-01`;
const egypt = (loc: string) => (loc === "ar" ? "مصر" : "Egypt");
const uae = (loc: string) => (loc === "ar" ? "الإمارات" : "UAE");

let n = 0;
/** A number no other test uses. */
const newPhone = () => `+9715${String(Date.now() + n++).slice(-8)}`;
const newEmail = () => `e2e-${Date.now()}-${n++}@example.com`;
const userOf = async (login: string) =>
  (await sql<{ id: string; role: string; name: string; phone: string | null; email: string | null; pending: boolean; terms: string | null; ai: string | null; gradeId: string | null; dob: string | null }>(
    `SELECT id, role, name, phone, email, "profilePending" AS pending, "termsAcceptedAt" AS terms, "aiConsentAt" AS ai, "gradeId", "dateOfBirth" AS dob FROM "User" WHERE phone = $1 OR email = $1`,
    [login],
  ))[0];

const details = (page: Page) => page.locator('form:has(input[name="acceptTerms"])');
const submit = (page: Page) => details(page).locator('button:not([type]), button[type="submit"]').last().click();
const onForm = (u: URL) => u.pathname.endsWith("/complete-profile");

async function fillStepOne(page: Page, loc: string, login: string, query = "") {
  // Signup allows 5 accounts an hour per network, and every e2e project signs up from the same address.
  await sql(`DELETE FROM "AuthAttempt" WHERE key LIKE 'signup%'`);
  await page.goto(`/${loc}/signup${query}`);
  if (login.includes("@")) {
    await page.locator('label:has(input[name="by"][value="email"])').click();
    await page.fill('input[name="email"]', login);
  } else {
    await page.fill('input[type="tel"]', login.slice(4)); // the picker starts on +971
  }
  await page.fill('input[name="password"]', PASSWORD);
  await page.locator('form:has(input[name="password"])').locator('button:not([type]), button[type="submit"]').last().click();
}

/** Step one, up to the details form. */
async function join(page: Page, loc: string, login: string, query = "") {
  await fillStepOne(page, loc, login, query);
  await page.waitForURL(onForm, { timeout: 30_000 });
}

async function fillDetails(page: Page, country: string, dob: string) {
  await page.fill('input[name="name"]', "E2E Signup Student");
  await page.selectOption('select[name="countryId"]', { label: country }); // the grade list opens once a country is chosen
  await page.selectOption('select[name="gradeId"]', { index: 1 });
  await page.fill('input[name="dateOfBirth"]', dob);
  await page.check('input[name="acceptTerms"]');
}

/** An Egyptian 14-year-old: below Egypt's guardian age of 15, so the guardian fields are filled. */
async function egyptTeen(page: Page, loc: string, phone: string) {
  await join(page, loc, phone);
  await page.reload(); // a form the server drew can be posted without the browser's own checks (forceSubmit)
  await fillDetails(page, egypt(loc), born(14));
  await page.fill('input[name="guardianName"]', "E2E Guardian");
  await page.locator('input[type="tel"]').fill(phone.slice(4, -1) + ((Number(phone.slice(-1)) + 1) % 10)); // one digit off the student's
  await page.fill('input[name="guardianEmail"]', "guardian-e2e@example.com");
}

/** Submits past the browser's own `required`, so the server rule is what answers. */
const forceSubmit = (page: Page) => details(page).evaluate((f: HTMLFormElement) => f.submit());

test("a phone and a password make the account; the details finish it and lead to the student's grade", async ({ page, loc }) => {
  const phone = newPhone();
  await join(page, loc, phone);
  // The account is there, and waiting.
  expect(await userOf(phone)).toMatchObject({ pending: true, role: "STUDENT", name: "", email: null, ai: null });
  // The number is known, so it is not asked again; an email is offered.
  await expect(page.locator('input[type="tel"]')).toHaveCount(0);
  await expect(page.locator('input[name="email"]')).toHaveCount(1);
  await fillDetails(page, uae(loc), born(14));
  // 14 in the UAE: no guardian.
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(0);
  await submit(page);
  await page.waitForURL((u) => /\/courses\/c\/ae\/\d+$/.test(u.pathname), { timeout: 30_000 });
  const user = await userOf(phone);
  expect(user).toMatchObject({ pending: false, name: "E2E Signup Student" });
  expect(user.gradeId).not.toBeNull();
  expect(user.terms).not.toBeNull();
  // The tick names the AI service, so ticking it also turns AI on.
  expect(user.ai).not.toBeNull();
  expect(await sql(`SELECT 1 FROM "GuardianConsent" WHERE "studentId" = $1`, [user.id])).toHaveLength(0);
  // Both steps are counted.
  const events = await sql<{ name: string }>(`SELECT DISTINCT name FROM "AnalyticsEvent" WHERE "userId" = $1 AND name IN ('signup_completed','profile_viewed','profile_completed')`, [user.id]);
  expect(events).toHaveLength(3);
});

test("with an email the phone is asked in the details, and nothing else opens before", async ({ page, loc }) => {
  const [email, phone] = [newEmail(), newPhone()];
  const wanted = `/${loc}/courses`;
  await join(page, loc, email, `?next=${encodeURIComponent(wanted)}`);
  await expect(page.locator('input[type="tel"]')).toHaveCount(1);
  await expect(page.locator('input[name="email"]')).toHaveCount(0);

  for (const path of ["", "/courses", "/dashboard", "/me", "/teachers", "/checkout"]) {
    await page.goto(`/${loc}${path}`);
    expect(new URL(page.url()).pathname, path).toBe(`/${loc}/complete-profile`);
  }
  for (const path of ["/terms", "/privacy", "/refund", "/contact", "/delete-account", "/account"]) {
    await page.goto(`/${loc}${path}`);
    expect(new URL(page.url()).pathname, path).toBe(`/${loc}${path}`);
  }
  // Signing out and in again does not get around it.
  await page.context().clearCookies();
  await signInAs(page, loc, email, PASSWORD);
  await page.goto(wanted);
  await expect(page).toHaveURL((u) => onForm(u));

  await fillDetails(page, uae(loc), born(16));
  await page.fill('input[type="tel"]', phone.slice(4));
  await submit(page);
  // Back to the page they wanted, and the block is gone at once.
  await page.waitForURL((u) => u.pathname === wanted, { timeout: 30_000 });
  await page.goto(`/${loc}`);
  expect(new URL(page.url()).pathname).toBe(`/${loc}`);
  expect(await userOf(email)).toMatchObject({ pending: false, phone });
});

test("finishing on one device frees the other one too", async ({ page, loc, browser }) => {
  const phone = newPhone();
  await join(page, loc, phone);
  const other = await browser.newContext();
  const second = await steady(await other.newPage());
  await signInAs(second, loc, phone, PASSWORD);
  await second.goto(`/${loc}/courses`);
  expect(onForm(new URL(second.url()))).toBe(true);

  await fillDetails(page, uae(loc), born(16));
  await submit(page);
  await page.waitForURL((u) => !onForm(u), { timeout: 30_000 });

  // This browser's session still says "waiting"; it renews itself and goes on to the page that was asked for.
  await second.goto(`/${loc}/teachers`);
  await second.waitForURL((u) => u.pathname === `/${loc}/teachers`, { timeout: 30_000 });
  await second.goto(`/${loc}/courses`);
  expect(new URL(second.url()).pathname).toBe(`/${loc}/courses`);
  await other.close();
});

test("an Egyptian student under 15 gets an unverified consent record with the guardian email", async ({ page, loc }) => {
  const phone = newPhone();
  await egyptTeen(page, loc, phone);
  await page.check('input[name="guardianConsent"]');
  // No WhatsApp here, as on the live site: the approval link can only go by email, so the form insists on one.
  const guardianEmail = page.locator('input[name="guardianEmail"]');
  await expect(guardianEmail).toHaveAttribute("required", "");
  await expect(details(page)).not.toContainText(/واتساب ولي الأمر|parent one WhatsApp/);
  await submit(page);
  await page.waitForURL((u) => /\/courses\/c\/eg\/\d+$/.test(u.pathname), { timeout: 30_000 });

  const rows = await sql<Consent>(
    `SELECT gc."source", gc."guardianName", gc."guardianEmail", gc."parentId", gc."rulesVersion", gc."verifiedAt"
       FROM "GuardianConsent" gc JOIN "User" u ON u.id = gc."studentId"
      WHERE u.phone = $1`,
    [phone],
  );
  // The guardian agreed to the privacy text, not the live-lecture rules. A sign-up declaration is not verification: the
  // guardian still has to open the link.
  expect(rows).toEqual([{ source: "SIGNUP", guardianName: "E2E Guardian", guardianEmail: "guardian-e2e@example.com", parentId: null, rulesVersion: PRIVACY_VERSION, verifiedAt: null }]);

  // Until the guardian opens the link, the student can have it sent again. No mail service here, so the form says it failed.
  await page.goto(`/${loc}/account`);
  const card = page.locator("section[aria-labelledby=guardian-link]");
  await expect(card).toContainText("gu...@example.com");
  await card.getByRole("button").click();
  await expect(card.getByRole("alert")).toBeVisible();

  // The account is stored as +971…, and the student can still sign in with the local number they know.
  await page.context().clearCookies();
  await signInAs(page, loc, `0${phone.slice(4)}`, PASSWORD);
  await expect(page).not.toHaveURL(/signin/);
});

test("the details form marks what is mandatory, and its guardian fields follow the country", async ({ page, loc }) => {
  await join(page, loc, newEmail());
  await expect(details(page).locator('select[aria-label] option[value="966"]')).toHaveCount(1);
  // Every required control is announced by the browser as required; the star is its visible twin. The two role buttons have none.
  await expect(details(page).locator('span[aria-hidden="true"].text-down')).toHaveCount(await details(page).locator("[required]").count());

  const guardian = page.locator('input[name="guardianName"]');
  await expect(guardian).toHaveCount(0);
  await page.selectOption('select[name="countryId"]', { label: uae(loc) });
  await page.fill('input[name="dateOfBirth"]', born(14));
  await expect(guardian).toHaveCount(0);
  await page.selectOption('select[name="countryId"]', { label: egypt(loc) });
  await expect(guardian).toHaveCount(1);
  await page.fill('input[name="dateOfBirth"]', born(16));
  await expect(guardian).toHaveCount(0);
});

test("under 13 there is no student account: the form turns it into a parent account", async ({ page, loc }) => {
  const phone = newPhone();
  await join(page, loc, phone);
  await page.reload();
  await fillDetails(page, uae(loc), born(10));
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(0);
  await forceSubmit(page);
  await expect(page.locator("#profile-error")).toBeVisible();
  expect(await userOf(phone)).toMatchObject({ pending: true, dob: null });

  await page.fill('input[name="dateOfBirth"]', born(10));
  await page.locator('div[role="status"]:has(button)').locator("button").click();
  await expect(page.locator('select[name="countryId"]')).toHaveCount(0);
  await page.fill('input[name="name"]', "E2E Signup Parent");
  await page.check('input[name="acceptTerms"]');
  await submit(page);
  await page.waitForURL((u) => u.pathname === `/${loc}/parent`, { timeout: 30_000 });
  expect(await userOf(phone)).toMatchObject({ pending: false, role: "PARENT", dob: null, gradeId: null });
});

test("a parent link opens the details on the parent side: a name is enough", async ({ page, loc }) => {
  const phone = newPhone();
  await join(page, loc, phone, "?type=PARENT");
  await expect(page.locator('input[name="type"][value="PARENT"]')).toBeChecked();
  await expect(page.locator('input[name="dateOfBirth"]')).toHaveCount(0);
  await page.fill('input[name="name"]', "E2E Signup Parent");
  await page.check('input[name="acceptTerms"]');
  await submit(page);
  await page.waitForURL((u) => u.pathname === `/${loc}/parent`, { timeout: 30_000 });
  expect(await userOf(phone)).toMatchObject({ pending: false, role: "PARENT", email: null, dob: null, gradeId: null });
});

test("the server refuses details without the terms, without the guardian's consent, or with the student's own number as the guardian's", async ({ page, loc }) => {
  const phone = newPhone();
  await egyptTeen(page, loc, phone);
  await forceSubmit(page); // no consent tick
  await expect(page.locator("#profile-error")).toBeVisible();
  expect(await userOf(phone)).toMatchObject({ pending: true, gradeId: null });

  await page.goto(`/${loc}/complete-profile`);
  await fillDetails(page, egypt(loc), born(14));
  await page.fill('input[name="guardianName"]', "E2E Guardian");
  await page.locator('input[type="tel"]').fill(phone.slice(4));
  await page.check('input[name="guardianConsent"]');
  await forceSubmit(page);
  await expect(page.locator("#profile-error")).toBeVisible();
  expect(await userOf(phone)).toMatchObject({ pending: true, gradeId: null });

  await page.goto(`/${loc}/complete-profile`);
  await fillDetails(page, uae(loc), born(16));
  await page.uncheck('input[name="acceptTerms"]');
  await forceSubmit(page);
  await expect(page.locator("#profile-error")).toBeVisible();
  expect(await userOf(phone)).toMatchObject({ pending: true, ai: null });
});

test("a number or an address that has an account gets an answer that does not confirm it", async ({ page, loc }) => {
  const taken = await freshStudent("Taken");
  const email = newEmail();
  await sql(`UPDATE "User" SET phone = $2, email = $3 WHERE id = $1`, [taken.id, `+971${taken.phone.slice(1)}`, email]);
  for (const login of [`+971${taken.phone.slice(1)}`, email]) {
    await fillStepOne(page, loc, login);
    await expect(page.locator("#signup-error")).toBeVisible();
    await expect(page.locator("#signup-error")).toContainText(loc === "ar" ? "إن كان" : /if (you have|this email has)/i);
    // What was typed is still there, on the side that was chosen.
    await expect(page.locator(login === email ? 'input[name="email"]' : 'input[type="tel"]')).toHaveValue(login === email ? email : login.slice(4));
  }
});

test("a student from before this change, with details missing, is not stopped", async ({ page, loc }) => {
  const { phone } = await freshStudent("Old account");
  await signInAs(page, loc, phone);
  for (const path of ["", "/courses", "/teachers"]) {
    await page.goto(`/${loc}${path}`);
    expect(new URL(page.url()).pathname, path).toBe(`/${loc}${path}`);
  }
});
