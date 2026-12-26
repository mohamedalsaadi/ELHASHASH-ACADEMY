// Limits, codes and links that must hold when requests arrive together, against a real database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, person, together } from "./helpers";

const h = vi.hoisted(() => ({ user: null as null | { id: string; role: string }, mail: [] as { to: string; html: string }[], ip: "10.0.0.1", mailFails: false }));
vi.mock("@/auth", () => ({ auth: async () => (h.user ? { user: h.user } : null), signIn: vi.fn(), signOut: vi.fn(), ChildAgeError: class extends Error {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers({ "x-forwarded-for": h.ip, "x-real-ip": h.ip }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: (to: string) => { throw new Error(`REDIRECT ${to}`); },
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/mail", async (original) => ({ ...(await original<object>()), sendMail: async (m: { to: string; html: string }) => { h.mail.push(m); return !h.mailFails; } }));

import { checkOtp, issueOtp, OTP_MAX_TRIES } from "@/lib/otp";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const wrong = (i: number) => String(100_000 + i);

beforeEach(() => {
  h.user = null;
  h.mail.length = 0;
  h.mailFails = false;
  h.ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
});

describe("a sign-in code", () => {
  it("is compared five times at most, however the tries arrive", async () => {
    const phone = `+97150${String(Date.now()).slice(-7)}`;
    const code = await issueOtp(phone);
    await together(30, (i) => checkOtp(phone, wrong(i)));
    expect((await db.otpCode.findFirstOrThrow({ where: { phone } })).attempts).toBe(OTP_MAX_TRIES);
    expect(await checkOtp(phone, code)).toBe(false);
  });

  it("works on the last allowed try, once", async () => {
    const phone = `+97150${String(Date.now() + 1).slice(-7)}`;
    const code = await issueOtp(phone);
    for (let i = 0; i < OTP_MAX_TRIES - 1; i++) expect(await checkOtp(phone, wrong(i))).toBe(false);
    expect(await checkOtp(phone, code)).toBe(true);
    expect(await checkOtp(phone, code)).toBe(false);
  });

  it("opens one session when the right code is sent twice at once", async () => {
    const phone = `+97150${String(Date.now() + 2).slice(-7)}`;
    const code = await issueOtp(phone);
    expect((await together(4, () => checkOtp(phone, code))).filter(Boolean)).toHaveLength(1);
  });
});
