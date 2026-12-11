// The owner's integrations page: staff only, lists every service as connected or not, never shows a value.
import { test, expect } from "./fixtures";

test("integrations page: admin only, set or not set per service, no secret in the page", async ({ page, loc, signIn }) => {
  await page.goto(`/${loc}/admin/integrations`);
  await expect(page).toHaveURL(/signin/);

  await signIn("admin");
  await page.goto(`/${loc}/admin/integrations`);
  await expect(page.locator("main h1")).toBeVisible();
  const rows = page.locator("main table tbody tr");
  expect(await rows.count()).toBeGreaterThan(15);
  await expect(page.locator("main table")).toContainText(loc === "ar" ? "غير متصلة" : "Not connected");

  const html = await page.content();
  for (const secret of ["postgresql://", "postgres://", "e2e-pass-1234", "preview-only-secret"]) expect(html).not.toContain(secret);
});
