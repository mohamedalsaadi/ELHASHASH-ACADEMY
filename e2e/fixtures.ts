import { test as base, expect, type Page } from "@playwright/test";
import { PASSWORD, PERSONAS, type Persona } from "./personas";

export type Fixtures = { loc: "ar" | "en" };

export const test = base.extend<Fixtures & { signIn: (who: Persona) => Promise<void> }>({
  loc: ["ar", { option: true }],
  page: async ({ page }, use) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await use(await steady(page));
  },
  signIn: async ({ page, loc }, use) => {
    // `use` here is Playwright's fixture callback, not a React hook.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await use(async (who) => {
      await signInAs(page, loc, PERSONAS[who].phone);
    });
  },
});
export { expect };

/**
 * Every page a test opens goes through here; `test`'s own page already does, a page from browser.newContext() must.
 * - It waits until React has taken over the page. Before that a chosen file or a changed select is lost, because React puts
 *   its own state back, and a slow machine makes that gap long enough to fail a test, or to pass one for the wrong reason.
 * - `next dev` can read its own half-written manifest and answer 500 once. Only that error is retried: any other 500 is the
 *   app's and must fail the test.
 * E2E_SLOW=1 reproduces a busy CI machine here: a slower processor, later scripts, and React held back for a second after
 * the page has loaded, which is what a test that does not wait trips over.
 */
export async function steady(page: Page) {
  if (process.env.E2E_SLOW) {
    await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.route(/\/_next\/static\/.*\.js/, async (route) => {
      await new Promise((r) => setTimeout(r, 150));
      await route.continue().catch(() => {});
    });
    await page.addInitScript(() => {
      // React does its work in messages it posts to itself; keep them until a second after the load.
      const post = MessagePort.prototype.postMessage;
      let held: (() => void)[] | null = [];
      MessagePort.prototype.postMessage = function (this: MessagePort, ...args: unknown[]) {
        const send = () => post.apply(this, args as [unknown]);
        if (held) held.push(send);
        else send();
      };
      addEventListener("load", () => setTimeout(() => { const all = held ?? []; held = null; all.forEach((f) => f()); }, 1000));
    });
  }
  const hydrated = () =>
    page.waitForFunction(() => {
      // Hidden inputs are left out: React skips the ones it added to a form itself.
      const parts = [...document.querySelectorAll("body :is(form, button, input:not([type=hidden]), select, textarea)")];
      if (document.readyState !== "complete" || !parts.every((el) => Object.keys(el).some((k) => k.startsWith("__reactFiber$")))) return false;
      // WebKit has no requestIdleCallback.
      return new Promise<boolean>((r) => ("requestIdleCallback" in window ? requestIdleCallback(() => r(true), { timeout: 2000 }) : setTimeout(() => r(true), 100)));
    });
  const [goto, reload, waitForURL] = [page.goto.bind(page), page.reload.bind(page), page.waitForURL.bind(page)];
  const load = async (go: () => ReturnType<Page["reload"]>) => {
    let res = await go();
    if (res?.status() === 500 && (await res.text().catch(() => "")).includes("Unexpected end of JSON input")) res = await go();
    await hydrated();
    return res;
  };
  page.goto = (url, options) => load(() => goto(url, options));
  page.reload = (options) => load(() => reload(options));
  page.waitForURL = async (url, options) => {
    await waitForURL(url, options);
    await hydrated();
  };
  return page;
}

export async function signInAs(page: Page, loc: string, login: string, password = PASSWORD) {
  // The password form; with WhatsApp set up, the phone-code screen is the front door.
  await page.goto(`/${loc}/signin?password=1`);
  await page.locator('input[name="login"]').fill(login);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('form button[type="submit"], form button:not([type])').last().click();
  await page.waitForURL((u) => !u.pathname.endsWith("/signin"), { timeout: 30_000 });
}

/** True when the page was refused: the browser ended up somewhere else, or on the not-found page. */
export async function isRefused(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  // A redirect thrown under a Suspense boundary is applied by the client router, a moment after the load.
  await page.waitForURL((u) => !u.pathname.startsWith(path), { timeout: 5_000 }).catch(() => {});
  if (!new URL(page.url()).pathname.startsWith(path)) return true;
  return (await page.locator("[data-not-found]").count()) > 0;
}
