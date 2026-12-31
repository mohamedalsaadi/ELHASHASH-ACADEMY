// What has to be noticed and finished later: payments, credit notes, guardian links and privacy mail.
import { createHmac, randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, fakeZiina, orderFor, person } from "./helpers";

const h = vi.hoisted(() => ({
  user: null as null | { id: string; role: string },
  mail: [] as { to: string; html: string }[],
  mailFails: false,
  drafted: [] as string[],
  later: [] as Promise<unknown>[],
}));
vi.mock("@/auth", () => ({ auth: async () => (h.user ? { user: h.user } : null), signIn: vi.fn(), refreshSession: vi.fn(), signOut: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (f: () => Promise<unknown>) => void h.later.push(f()) }));
vi.mock("@/lib/mail", async (original) => ({ ...(await original<object>()), sendMail: async (m: { to: string; html: string }) => { h.mail.push(m); return !h.mailFails; } }));
vi.mock("@/lib/ai", async (original) => ({
  ...(await original<object>()),
  askJson: async (a: { parts: { text: string }[] }) => { h.drafted.push(a.parts[0].text); return { model: "m", data: { reply: "Hello", flag: "none", reason: "" } }; },
}));

import { applyPaymentOutcome, revokeOrder } from "@/lib/payments";
import { GET as nightly } from "@/app/api/cron/retention/route";
import { completeProfile } from "@/app/[locale]/complete-profile/actions";
import { signUp } from "@/app/[locale]/signup/actions";
import { resendGuardianLink } from "@/app/[locale]/account/actions";
import { POST as inbound } from "@/app/api/webhooks/resend-inbound/route";

const HOUR = 3_600_000;
const ago = (ms: number) => new Date(Date.now() - ms);
const run = async () => {
  process.env.CRON_SECRET = "s";
  const res = await nightly(new Request("http://localhost", { headers: { authorization: "Bearer s" } }));
  expect(res.status).toBe(200);
  return res.json();
};
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const intent = (id: string, status: string, amount = 40_000) => ({ id, status, amount, currency_code: "AED" });

beforeEach(async () => {
  vi.unstubAllGlobals();
  Object.assign(h, { user: null, mailFails: false });
  h.mail.length = h.drafted.length = h.later.length = 0;
  await db.order.updateMany({ where: { status: "PENDING" }, data: { status: "EXPIRED", createdAt: ago(30 * 24 * HOUR) } });
});

describe("the nightly check of payments", () => {
  it.each(["PENDING", "FAILED", "EXPIRED"] as const)("opens the course for a paid order that still says %s", async (status) => {
    const o = await orderFor((await person()).id, { status, createdAt: ago(5 * HOUR) });
    fakeZiina({ [o.gatewayOrderId!]: intent(o.gatewayOrderId!, "completed") });
    await run();
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("PAID");
    expect(await db.entitlement.count({ where: { orderId: o.id } })).toBe(1);
    expect(await db.siteLog.count({ where: { source: "payment.recovered", meta: { path: ["orderId"], equals: o.id } } })).toBe(1);
  });

  it("closes an unpaid order once its time is over, and leaves the others alone", async () => {
    const id = (await person()).id;
    const over = await orderFor(id, { createdAt: ago(80 * HOUR), expiresAt: ago(HOUR) });
    const open = await orderFor(id, { createdAt: ago(5 * HOUR) });
    const working = await orderFor(id, { createdAt: ago(80 * HOUR), expiresAt: ago(HOUR) });
    const fresh = await orderFor(id);
    fakeZiina({
      [over.gatewayOrderId!]: intent(over.gatewayOrderId!, "requires_payment_instrument"),
      [open.gatewayOrderId!]: intent(open.gatewayOrderId!, "requires_payment_instrument"),
      [working.gatewayOrderId!]: intent(working.gatewayOrderId!, "pending"),
      [fresh.gatewayOrderId!]: intent(fresh.gatewayOrderId!, "completed"),
    });
    await run();
    const status = async (o: { id: string }) => (await db.order.findUniqueOrThrow({ where: { id: o.id } })).status;
    expect([await status(over), await status(open), await status(working), await status(fresh)]).toEqual(["EXPIRED", "PENDING", "PENDING", "PENDING"]);
  });

  it("goes on with the rest when Ziina does not answer for one", async () => {
    const id = (await person()).id;
    const [a, b] = [await orderFor(id, { createdAt: ago(6 * HOUR) }), await orderFor(id, { createdAt: ago(5 * HOUR) })];
    fakeZiina({ [a.gatewayOrderId!]: "down", [b.gatewayOrderId!]: intent(b.gatewayOrderId!, "completed") });
    await run();
    expect((await db.order.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("PAID");
    expect((await db.order.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("PENDING");
  });
});

describe("a credit note", () => {
  it("that failed at the refund is issued the next night, once", async () => {
    fakeZiina();
    const o = await orderFor((await person()).id);
    await applyPaymentOutcome(o.id, `t:${randomUUID()}`, { kind: "paid", amount: 40_000, currency: "AED" }, {});
    const invoice = await db.document.findFirstOrThrow({ where: { orderId: o.id, kind: "INVOICE" } });
    await revokeOrder(o.id, {});
    await db.document.deleteMany({ where: { orderId: o.id, kind: "CREDIT_NOTE" } }); // as if issuing it had failed
    await run();
    await run();
    const notes = await db.document.findMany({ where: { orderId: o.id, kind: "CREDIT_NOTE" } });
    expect(notes.map((n) => [n.creditsDocumentId, n.total])).toEqual([[invoice.id, -invoice.total]]);
  });
});

describe("the guardian's link", () => {
  const teen = async () => {
    const grade = await db.grade.findFirstOrThrow({ where: { active: true, country: { code: "EG" } } });
    const phone = `+97150${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
    await db.authAttempt.deleteMany({ where: { key: { startsWith: "signup:" } } });
    await signUp(null, form({ by: "phone", locale: "en", phone, password: "long-enough-1" }));
    const { id } = await db.user.findUniqueOrThrow({ where: { phone } });
    h.user = { id, role: "STUDENT" };
    await expect(completeProfile(null, form({
      type: "STUDENT", locale: "en", name: "Test Teen", acceptTerms: "on", countryId: grade.countryId, gradeId: grade.id,
      dateOfBirth: `${new Date().getUTCFullYear() - 14}-01-01`, guardianName: "Test Guardian", guardianPhone: "+201012345678", guardianEmail: "guardian@example.test", guardianConsent: "on",
    }))).rejects.toThrow("REDIRECT");
    const u = await db.user.findUniqueOrThrow({ where: { id }, include: { guardianConsent: true } });
    return u;
  };
  const consent = (studentId: string) => db.guardianConsent.findUniqueOrThrow({ where: { studentId } });

  it("is reported to the owner when it could not be sent", async () => {
    const before = await db.siteLog.count({ where: { source: "guardian.send" } });
    h.mailFails = true;
    await teen();
    expect(await db.siteLog.count({ where: { source: "guardian.send" } })).toBe(before + 1);
  });

  it("can be sent again by the student, three times a day", async () => {
    const u = await teen();
    h.mail.length = 0;
    const first = u.guardianConsent!.verifyTokenHash;
    expect(await resendGuardianLink()).toBe("sent");
    expect(h.mail.map((m) => m.to)).toEqual(["guardian@example.test"]);
    expect((await consent(u.id)).verifyTokenHash).not.toBe(first);
    expect([await resendGuardianLink(), await resendGuardianLink(), await resendGuardianLink()]).toEqual(["sent", "sent", "limited"]);
  });

  it("keeps the earlier link working when sending again fails", async () => {
    const u = await teen();
    h.mailFails = true;
    expect(await resendGuardianLink()).toBe("failed");
    expect((await consent(u.id)).verifyTokenHash).toBe(u.guardianConsent!.verifyTokenHash);
  });

  it("is not sent again once the guardian has agreed", async () => {
    const u = await teen();
    await db.guardianConsent.update({ where: { studentId: u.id }, data: { verifiedAt: new Date() } });
    h.mail.length = 0;
    expect(await resendGuardianLink()).toBe("done");
    expect(h.mail).toHaveLength(0);
  });
});

describe("mail to support", () => {
  const send = async (subject: string, text: string) => {
    const secret = Buffer.from("inbound-secret").toString("base64");
    process.env.RESEND_INBOUND_SECRET = `whsec_${secret}`;
    const id = `e_${randomUUID()}`;
    const body = JSON.stringify({ type: "email.received", data: { email_id: id, from: "Someone <someone@example.test>", to: ["support@dhirwa.ae"], subject, text } });
    const ts = String(Math.floor(Date.now() / 1000));
    const signature = `v1,${createHmac("sha256", Buffer.from(secret, "base64")).update(`${id}.${ts}.${body}`).digest("base64")}`;
    const res = await inbound(new Request("http://localhost", { method: "POST", body, headers: { "svix-id": id, "svix-timestamp": ts, "svix-signature": signature } }));
    await Promise.all(h.later);
    return db.supportTicket.findUniqueOrThrow({ where: { id: ((await res.json()) as { ticket: string }).ticket } });
  };

  it.each([
    ["Please delete my child's data", "He no longer studies with you."],
    ["Question", "Under the PDPL I want a copy of the personal data you hold."],
    ["Account", "Close my account and remove everything."],
    ["طلب", "أرجو حذف حساب ابنتي وكل معلوماتها."],
    ["الخصوصية", "ما البيانات التي تحتفظون بها؟"],
  ])("about privacy goes to a person, not to the AI: %s", async (subject, text) => {
    const ticket = await send(subject, text);
    expect(h.drafted).toEqual([]);
    expect(ticket.topic).toBe("privacy");
    expect(ticket.aiDraft).toBeNull();
  });

  it.each([
    ["Price", "How much is the maths course for grade 12?"],
    ["فيديو", "الفيديو لا يعمل على هاتفي منذ أمس."],
  ])("about anything else still gets a draft: %s", async (subject, text) => {
    const ticket = await send(subject, text);
    expect(h.drafted).toHaveLength(1);
    expect(ticket.topic).toBe("general");
  });
});
