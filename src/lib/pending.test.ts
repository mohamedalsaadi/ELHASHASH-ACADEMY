import { describe, expect, it } from "vitest";
import { encode } from "next-auth/jwt";
import { cookiePending, pendingRedirect } from "./pending";

describe("pendingRedirect", () => {
  it("leads every page of the site back to the form, keeping where the person was going", () => {
    expect(pendingRedirect("/ar/courses/ae-12-math", "?src=ig")).toBe("/ar/complete-profile?next=%2Far%2Fcourses%2Fae-12-math%3Fsrc%3Dig");
    for (const p of ["/en/premiere/x", "/ar/dashboard", "/ar/checkout", "/en/live/1", "/ar/teachers/1", "/ar/parent", "/ar/teach"]) {
      expect(pendingRedirect(p)).toBe(`${p.slice(0, 3)}/complete-profile?next=${encodeURIComponent(p)}`);
    }
  });
  it("does not send them back to the home page or the sign-up form afterwards", () => {
    for (const p of ["/ar", "/ar/", "/ar/signup"]) expect(pendingRedirect(p)).toBe("/ar/complete-profile");
  });
  it("leaves the form, the legal pages, help, and deleting the account open", () => {
    for (const p of ["complete-profile", "terms", "privacy", "refund", "contact", "delete-account", "account", "verify/abc", "guardian/confirm", "reset/abc", "signin"]) {
      expect(pendingRedirect(`/ar/${p}`)).toBeNull();
    }
    // A name that only starts like an open page is not one.
    expect(pendingRedirect("/ar/accounts")).not.toBeNull();
    // Before a language is chosen the language redirect comes first.
    expect(pendingRedirect("/courses")).toBeNull();
  });
});

describe("cookiePending", () => {
  const secret = "unit-test-secret-0123456789";
  const cookie = async (name: string, token: Record<string, unknown>, key = secret) => new Headers({ cookie: `${name}=${await encode({ token, secret: key, salt: name })}` });
  it("reads the flag from either session cookie, and is false for anything it cannot read", async () => {
    process.env.AUTH_SECRET = secret;
    for (const name of ["authjs.session-token", "__Secure-authjs.session-token"]) {
      expect(await cookiePending(await cookie(name, { sub: "u", pending: true }))).toBe(true);
      expect(await cookiePending(await cookie(name, { sub: "u", pending: false }))).toBe(false);
      expect(await cookiePending(await cookie(name, { sub: "u" }))).toBe(false);
    }
    expect(await cookiePending(new Headers())).toBe(false);
    expect(await cookiePending(await cookie("authjs.session-token", { pending: true }, "another-secret-0123456789"))).toBe(false);
  });
});
