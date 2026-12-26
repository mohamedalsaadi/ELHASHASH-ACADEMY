// What has to be noticed and finished later: payments, credit notes, guardian links and privacy mail.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, fakeZiina, orderFor, person } from "./helpers";

const h = vi.hoisted(() => ({
  user: null as null | { id: string; role: string },
  mail: [] as { to: string; html: string }[],
  mailFails: false,
  drafted: [] as string[],
  later: [] as Promise<unknown>[],
}));
vi.mock("@/auth", () => ({ auth: async () => (h.user ? { user: h.user } : null), signIn: vi.fn(), signOut: vi.fn() }));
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
