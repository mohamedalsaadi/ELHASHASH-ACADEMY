// Limits, codes and links that must hold when requests arrive together, against a real database.
import { randomUUID } from "node:crypto";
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

import { linkChild } from "@/app/[locale]/parent/actions";
import { updateProfile } from "@/app/[locale]/account/actions";
import { verifyEmail } from "@/app/[locale]/verify/[token]/actions";
import { checkOtp, issueOtp, OTP_MAX_TRIES } from "@/lib/otp";
import { hashToken } from "@/lib/token-utils";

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

describe("linking a child by code", () => {
  const withCode = async (code: string) => {
    const student = await person();
    await db.parentCode.create({ data: { studentId: student.id, codeHash: hashToken(code), expiresAt: new Date(Date.now() + 600_000) } });
    return student;
  };
  const asParent = async () => {
    const parent = await person({ role: "PARENT" });
    h.user = { id: parent.id, role: "PARENT" };
    return parent;
  };

  it("looks at ten tries and no more, sent one by one or all together", async () => {
    const student = await withCode("654321");
    await asParent();
    const answers = await together(40, (i) => linkChild(null, form({ phone: student.phone!, code: wrong(i) })));
    expect(answers.filter((a) => a === "bad_code")).toHaveLength(10);
    expect(await linkChild(null, form({ phone: student.phone!, code: "654321" }))).toBe("not_found");
  });

  it("accepts the right code the first time, and a double press does no harm", async () => {
    const student = await withCode("654321");
    const parent = await asParent();
    const answers = await together(3, () => linkChild(null, form({ phone: student.phone!, code: "654321" })));
    expect(answers.filter((a) => a === "ok")).toHaveLength(1);
    expect(answers.filter((a) => a === "already")).toHaveLength(2);
    expect(await db.parentLink.count({ where: { parentId: parent.id, studentId: student.id } })).toBe(1);
  });

  it("uses a code for one parent only", async () => {
    const student = await withCode("654321");
    for (let i = 0; i < 5; i++) {
      await db.parentCode.upsert({ where: { studentId: student.id }, create: { studentId: student.id, codeHash: hashToken("654321"), expiresAt: new Date(Date.now() + 600_000) }, update: {} });
      await db.parentLink.deleteMany({ where: { studentId: student.id } });
      const parents = [await person({ role: "PARENT" }), await person({ role: "PARENT" })];
      // The session is read first thing, so each call keeps its own parent.
      const calls = parents.map((p) => { h.user = { id: p.id, role: "PARENT" }; return linkChild(null, form({ phone: student.phone!, code: "654321" })); });
      await Promise.all(calls);
      expect(await db.parentLink.count({ where: { studentId: student.id } })).toBe(1);
    }
  });
});

describe("a confirmation link", () => {
  const linkIn = (html: string) => /\/verify\/([^"]+)"/.exec(html)![1];
  it("confirms only the address it was sent to", async () => {
    const u = await person();
    h.user = { id: u.id, role: "STUDENT" };
    const [first, second] = [`a-${randomUUID()}@example.test`, `b-${randomUUID()}@example.test`];
    await updateProfile(null, form({ name: "Test Person", email: first }));
    await updateProfile(null, form({ name: "Test Person", email: second }));
    const [old, current] = h.mail.map((m) => linkIn(m.html));
    expect(await verifyEmail(null, form({ token: old }))).toBe("invalid");
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).emailVerifiedAt).toBeNull();
    await expect(verifyEmail(null, form({ token: current }))).rejects.toThrow("REDIRECT");
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).emailVerifiedAt).not.toBeNull();
  });

  it("keeps working when only the name changes", async () => {
    const u = await person();
    h.user = { id: u.id, role: "STUDENT" };
    const email = `c-${randomUUID()}@example.test`;
    await updateProfile(null, form({ name: "Test Person", email }));
    await updateProfile(null, form({ name: "Another Name", email }));
    await expect(verifyEmail(null, form({ token: linkIn(h.mail[0].html) }))).rejects.toThrow("REDIRECT");
  });
});
