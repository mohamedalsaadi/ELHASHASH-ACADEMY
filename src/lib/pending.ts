import { getToken } from "next-auth/jwt";

/**
 * Does the session cookie itself still say the account's details are missing? Reads the cookie, not the database: this is
 * what src/middleware.ts acts on, and it can lag behind the row when the form was finished on another device.
 */
export async function cookiePending(headers: Headers): Promise<boolean> {
  const secureCookie = (headers.get("cookie") ?? "").includes("__Secure-authjs.session-token");
  const token = await getToken({ req: { headers }, secret: process.env.AUTH_SECRET, secureCookie }).catch(() => null);
  return token?.pending === true;
}

/**
 * What an account with missing details may still open: the form itself, the legal and help pages, links from an email or a
 * guardian's message, and the account page, which is where an account is deleted. Everything else leads to the form.
 */
const OPEN = /^\/(?:ar|en)\/(?:complete-profile|account|delete-account|terms|privacy|refund|contact|faq|accessibility|offline|signin|forgot|reset|verify|guardian|invite)(?:\/|$)/;
const LOCALED = /^\/(ar|en)(?:\/|$)/;

/** The form's address for a page a pending account may not open yet, or null when the page is open. */
export function pendingRedirect(pathname: string, search = ""): string | null {
  const locale = LOCALED.exec(pathname)?.[1];
  if (!locale || OPEN.test(pathname)) return null;
  // Home and the sign-up page are not somewhere to return to: afterwards the student goes to their own grade.
  if (/^\/(?:ar|en)(?:\/signup)?\/?$/.test(pathname)) return `/${locale}/complete-profile`;
  return `/${locale}/complete-profile?next=${encodeURIComponent(pathname + search)}`;
}
