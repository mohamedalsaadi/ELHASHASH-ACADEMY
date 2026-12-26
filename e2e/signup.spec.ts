import { test, expect, signInAs } from "./fixtures";
import { sql } from "./db";
import { PRIVACY_VERSION } from "../src/lib/legal";

// Signup is the only place a student account is created without a parent in the loop, so the age rules live here:
// no student account under 13, and a guardian's consent record for a teen below their country's guardian age
// (GUARDIAN_AGE in src/lib/age.ts: Egypt 15, UAE 13).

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

async function fillStudent(page: import("@playwright/test").Page, loc: string, phone: string, email: string, country: string, dob: string) {
  // Signup allows 5 accounts an hour per network, and every e2e project signs up from the same address.
  await sql(`DELETE FROM "AuthAttempt" WHERE key LIKE 'signup:%'`);
  await page.goto(`/${loc}/signup`);
  await page.fill('input[name="name"]', "E2E Signup Student");
  await page.fill('input[name="email"]', email);
  await page.fill('input[type="tel"]', phone.slice(4)); // the picker starts on +971
  await page.selectOption('select[name="countryId"]', { label: country }); // the grade list opens once a country is chosen
  await page.selectOption('select[name="gradeId"]', { index: 1 });
  await page.fill('input[name="dateOfBirth"]', dob);
  await page.fill('input[name="password"]', "e2e-pass-1234");
  await page.check('input[name="acceptTerms"]');
}

/** An Egyptian 14-year-old: below Egypt's guardian age of 15, so the guardian fields are filled. */
async function fillEgyptTeen(page: import("@playwright/test").Page, loc: string, phone: string, email: string) {
  await fillStudent(page, loc, phone, email, egypt(loc), born(14));
  await page.fill('input[name="guardianName"]', "E2E Guardian");
  await page.locator('input[type="tel"]').nth(1).fill(phone.slice(4, -1) + ((Number(phone.slice(-1)) + 1) % 10)); // the guardian's number: one digit off the student's
  await page.fill('input[name="guardianEmail"]', "guardian-e2e@example.com");
}

test("an Egyptian student under 15 gets an unverified consent record with the guardian email", async ({ page, loc }) => {
  const stamp = String(Date.now());
  const phone = `+9715${stamp.slice(-8)}`;
  await fillEgyptTeen(page, loc, phone, `signup-${stamp}@example.com`);
  await page.check('input[name="guardianConsent"]');
  const form = page.locator('form:has(input[name="guardianName"])');
  await form.locator('button:not([type]), button[type="submit"]').last().click();
  await page.waitForURL((u) => !u.pathname.endsWith("/signup"), { timeout: 30_000 });
  // Signing up lands the student on the home page.
  await expect(page).toHaveURL(new RegExp(`/${loc}/?$`));

  const rows = await sql<Consent>(
    `SELECT gc."source", gc."guardianName", gc."guardianEmail", gc."parentId", gc."rulesVersion", gc."verifiedAt"
       FROM "GuardianConsent" gc JOIN "User" u ON u.id = gc."studentId"
      WHERE u.phone = $1`,
    [phone],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].source).toBe("SIGNUP");
  expect(rows[0].guardianName).toBe("E2E Guardian");
  expect(rows[0].guardianEmail).toBe("guardian-e2e@example.com");
  expect(rows[0].parentId).toBeNull();
  // The guardian agreed to the privacy text, not the live-lecture rules.
  expect(rows[0].rulesVersion).toBe(PRIVACY_VERSION);
  // A signup declaration is not verification; the guardian still has to open the email link.
  expect(rows[0].verifiedAt).toBeNull();
  // The terms tick is recorded with the account.
  const accepted = await sql<{ termsAcceptedAt: string | null }>(`SELECT "termsAcceptedAt" FROM "User" WHERE phone = $1`, [phone]);
  expect(accepted[0].termsAcceptedAt).not.toBeNull();

  // Until the guardian opens the link, the student can have it sent again. No mail service here, so the form says it failed.
  await page.goto(`/${loc}/account`);
  const card = page.locator("section[aria-labelledby=guardian-link]");
  await expect(card).toContainText("gu...@example.com");
  await card.getByRole("button").click();
  await expect(card.getByRole("alert")).toBeVisible();

  // The account is stored as +971…, and the student can still sign in with the local number they know.
  await page.context().clearCookies();
  await signInAs(page, loc, `0${phone.slice(4)}`, "e2e-pass-1234");
  await expect(page).not.toHaveURL(/signin/);
});

test("a UAE student of 14 signs up alone, with no guardian record", async ({ page, loc }) => {
  const stamp = String(Date.now());
  const phone = `+9714${stamp.slice(-8)}`;
  await fillStudent(page, loc, phone, `uae14-${stamp}@example.com`, uae(loc), born(14));
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(0);
  await page.locator('form:has(input[name="acceptTerms"])').locator('button:not([type]), button[type="submit"]').last().click();
  await page.waitForURL((u) => !u.pathname.endsWith("/signup"), { timeout: 30_000 });
  const rows = await sql<{ n: number }>(`SELECT count(gc.*)::int AS n FROM "User" u LEFT JOIN "GuardianConsent" gc ON gc."studentId" = u.id WHERE u.phone = $1`, [phone]);
  expect(rows[0].n).toBe(0);
  // The terms tick names the AI service, so ticking it also turns AI on.
  const ai = await sql<{ at: Date | null }>(`SELECT "aiConsentAt" AS at FROM "User" WHERE phone = $1`, [phone]);
  expect(ai[0].at).not.toBeNull();
});

test("mandatory signup fields carry a red star and the phone has a country-code list", async ({ page, loc }) => {
  await page.goto(`/${loc}/signup`);
  const form = page.locator('form:has(input[name="acceptTerms"])');
  await expect(form.locator('select[aria-label] option[value="966"]')).toHaveCount(1);
  // Every required control is announced by the browser as required; the star is its visible twin.
  const required = await form.locator("[required]").count();
  await expect(form.locator('span[aria-hidden="true"].text-down')).toHaveCount(required);
});

test("the guardian fields follow the country's guardian age, and under 13 points to a parent account", async ({ page, loc }) => {
  await page.goto(`/${loc}/signup`);
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(0);
  await page.selectOption('select[name="countryId"]', { label: uae(loc) });
  await page.fill('input[name="dateOfBirth"]', born(14));
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(0);
  await page.selectOption('select[name="countryId"]', { label: egypt(loc) });
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(1);
  await page.fill('input[name="dateOfBirth"]', born(16));
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(0);
  // Under 13 there is no student account: the form says so and offers the parent account instead.
  await page.fill('input[name="dateOfBirth"]', born(10));
  await expect(page.locator('input[name="guardianName"]')).toHaveCount(0);
  const note = page.locator('div[role="status"]:has(button)');
  await expect(note).toBeVisible();
  await note.locator("button").click();
  await expect(page.locator('select[name="countryId"]')).toHaveCount(0);
});

test("the server refuses a student account under 13", async ({ page, loc }) => {
  const stamp = String(Date.now());
  const phone = `+9713${stamp.slice(-8)}`;
  await fillStudent(page, loc, phone, `child-${stamp}@example.com`, uae(loc), born(10));
  await page.locator('form:has(input[name="acceptTerms"])').evaluate((f: HTMLFormElement) => f.submit());
  await expect(page.locator("#signup-error")).toBeVisible();

  const rows = await sql<{ id: string }>(`SELECT id FROM "User" WHERE phone = $1`, [phone]);
  expect(rows).toHaveLength(0);
});

test("the server refuses an account when the terms are not accepted", async ({ page, loc }) => {
  const stamp = String(Date.now());
  const phone = `+9717${stamp.slice(-8)}`;
  await fillEgyptTeen(page, loc, phone, `noterms-${stamp}@example.com`);
  await page.check('input[name="guardianConsent"]');
  await page.uncheck('input[name="acceptTerms"]');
  // Submit past the browser's own `required`, so the server rule is what answers.
  await page.locator('form:has(input[name="guardianName"])').evaluate((f: HTMLFormElement) => f.submit());
  await expect(page.locator("#signup-error")).toBeVisible();

  const rows = await sql<{ id: string }>(`SELECT id FROM "User" WHERE phone = $1`, [phone]);
  expect(rows).toHaveLength(0);
});

test("the server refuses a student account with no guardian consent", async ({ page, loc }) => {
  const stamp = String(Date.now());
  const phone = `+9716${stamp.slice(-8)}`;
  await fillEgyptTeen(page, loc, phone, `noguardian-${stamp}@example.com`);
  // Submit past the browser's `required` on the checkbox, so the server-side rule is what answers.
  await page.locator('form:has(input[name="guardianName"])').evaluate((f: HTMLFormElement) => f.submit());
  await expect(page.locator("#signup-error")).toBeVisible();

  const rows = await sql<{ id: string }>(`SELECT id FROM "User" WHERE phone = $1`, [phone]);
  expect(rows).toHaveLength(0);
});

test("the server refuses a guardian number that is the student's own", async ({ page, loc }) => {
  const stamp = String(Date.now());
  const phone = `+9716${stamp.slice(-8)}`;
  await fillEgyptTeen(page, loc, phone, `sameguardian-${stamp}@example.com`);
  await page.locator('input[type="tel"]').nth(1).fill(phone.slice(4));
  await page.check('input[name="guardianConsent"]');
  await page.locator('form:has(input[name="guardianName"])').evaluate((f: HTMLFormElement) => f.submit());
  await expect(page.locator("#signup-error")).toBeVisible();

  const rows = await sql<{ id: string }>(`SELECT id FROM "User" WHERE phone = $1`, [phone]);
  expect(rows).toHaveLength(0);
});

test("a parent signs up with a password: no birth date, no email", async ({ page, loc }) => {
  await sql(`DELETE FROM "AuthAttempt" WHERE key LIKE 'signup:%'`);
  const phone = `50${String(Date.now()).slice(-7)}`;
  await page.goto(`/${loc}/signup?type=PARENT`);
  await page.fill('input[name="name"]', "E2E Signup Parent");
  await page.fill('input[type="tel"]', phone);
  await page.fill('input[name="password"]', "e2e-pass-1234");
  await page.check('input[name="acceptTerms"]');
  await page.locator('form:has(input[name="acceptTerms"])').locator('button:not([type]), button[type="submit"]').last().click();
  await page.waitForURL((u) => !u.pathname.endsWith("/signup"), { timeout: 30_000 });
  expect(await sql(`SELECT role, email, "dateOfBirth", "gradeId" FROM "User" WHERE phone = $1`, [`+971${phone}`])).toEqual([{ role: "PARENT", email: null, dateOfBirth: null, gradeId: null }]);
});
