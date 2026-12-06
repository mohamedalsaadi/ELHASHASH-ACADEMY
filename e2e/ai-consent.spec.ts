// AI features are opt-in (App Store rule 5.1.2(i)): a student agrees once, knowing the text goes to Google Gemini,
// and can withdraw on My account. The stored stamp is what the lesson assistant and AI marking check.
import { test, expect, signInAs } from "./fixtures";
import { freshStudent, sql } from "./db";

test("a student turns AI on and off on My account", async ({ page, loc }) => {
  const s = await freshStudent(`ai-${loc}-${test.info().project.name}`);
  await signInAs(page, loc, s.phone);
  const stamp = async () => (await sql<{ at: Date | null }>(`SELECT "aiConsentAt" AS at FROM "User" WHERE id = $1`, [s.id]))[0].at;

  await page.goto(`/${loc}/account`);
  const panel = page.locator("section", { has: page.locator('input[name="on"]') });
  await expect(panel).toContainText("Gemini");
  expect(await stamp()).toBeNull();

  await panel.locator("button").click();
  await expect.poll(stamp).not.toBeNull();
  await expect(panel.locator('input[name="on"]')).toHaveValue("0");

  await panel.locator("button").click();
  await expect.poll(stamp).toBeNull();
  await expect(panel.locator('input[name="on"]')).toHaveValue("1");
});
