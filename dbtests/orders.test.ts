// What an order can and cannot become, against a real database.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, fakeZiina, orderFor, person, sku, together } from "./helpers";

const h = vi.hoisted(() => ({ user: null as null | { id: string; role: string; name: string } }));
vi.mock("@/auth", () => ({ auth: async () => (h.user ? { user: h.user } : null), signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { applyPaymentOutcome, revokeOrder } from "@/lib/payments";
import { syncPaymentIntent } from "@/lib/ziina";
import { eraseAccount } from "@/lib/erasure";
import { markOrderPaid } from "@/app/[locale]/admin/actions";
import { POST as checkout } from "@/app/api/checkout/route";
import { findReward } from "@/lib/referral-reward";

const paid = { kind: "paid", amount: 40_000, currency: "AED" } as const;
const statusOf = async (id: string) => (await db.order.findUniqueOrThrow({ where: { id } })).status;
const openGrants = (orderId: string) => db.entitlement.count({ where: { orderId, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] } });

beforeEach(async () => {
  vi.unstubAllGlobals();
  fakeZiina();
});

describe("a refunded order stays refunded", () => {
  it("whatever payment message arrives later, and however many at once", async () => {
    const o = await orderFor((await person()).id);
    await applyPaymentOutcome(o.id, `t:${randomUUID()}`, paid, {});
    expect(await openGrants(o.id)).toBe(1);
    expect(await revokeOrder(o.id, {})).toBe(true);
    await together(4, () => applyPaymentOutcome(o.id, `t:${randomUUID()}`, paid, {}));
    expect(await statusOf(o.id)).toBe("REFUNDED");
    expect(await openGrants(o.id)).toBe(0);
    expect((await db.ledgerEntry.findMany({ where: { orderId: o.id } })).reduce((sum, l) => sum + l.gross, 0)).toBe(0);
  });

  it("when an admin presses Mark as paid on a page opened before the refund", async () => {
    const admin = await db.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    h.user = { id: admin.id, role: "ADMIN", name: admin.name };
    const o = await orderFor((await person()).id);
    await applyPaymentOutcome(o.id, `t:${randomUUID()}`, paid, {});
    await revokeOrder(o.id, {});
    const form = new FormData();
    form.set("id", o.id);
    await markOrderPaid(form);
    expect(await statusOf(o.id)).toBe("REFUNDED");
    expect(await openGrants(o.id)).toBe(0);
  });
});

describe("a genuine payment", () => {
  it("opens the course once when its message arrives several times together", async () => {
    const o = await orderFor((await person()).id);
    await together(5, () => applyPaymentOutcome(o.id, `t:${randomUUID()}`, paid, {}));
    expect(await statusOf(o.id)).toBe("PAID");
    expect(await openGrants(o.id)).toBe(1);
  });

  it.each(["FAILED", "EXPIRED"] as const)("still counts on an order that was %s", async (status) => {
    const o = await orderFor((await person()).id, { status });
    await applyPaymentOutcome(o.id, `t:${randomUUID()}`, paid, {});
    expect(await statusOf(o.id)).toBe("PAID");
    expect(await openGrants(o.id)).toBe(1);
  });
});

describe("a discount code with a limit", () => {
  const buyer = async () => {
    const grade = await db.grade.findFirstOrThrow({ where: { active: true, country: { code: "AE" } } });
    const u = await person();
    return db.user.update({ where: { id: u.id }, data: { gradeId: grade.id, dateOfBirth: new Date("2000-01-01") } });
  };
  const code = (data: { maxRedemptions?: number; perUser?: number; percentOff?: number }) =>
    db.coupon.create({ data: { code: `T${randomUUID().slice(0, 8)}`.toUpperCase(), percentOff: 10, ...data } });
  const pay = async (u: { id: string; role: string; name: string }, coupon?: string, skuId?: string) => {
    h.user = u;
    const res = await checkout(
      new Request("http://localhost/api/checkout", { method: "POST", body: JSON.stringify({ skuIds: [skuId ?? (await sku()).id], method: "CARD", locale: "en", ...(coupon ? { coupon } : {}) }) }),
    );
    return (await res.json()) as { orderId?: string; checkoutUrl?: string; error?: string };
  };

  it("is given to one order at a time, and works on the first try", async () => {
    const c = await code({ maxRedemptions: 1, perUser: 1 });
    const u = await buyer();
    const answers = await together(6, () => pay(u, c.code));
    expect(new Set(answers.flatMap((a) => a.orderId ?? [])).size).toBe(1);
    expect(await db.order.count({ where: { couponId: c.id, status: { in: ["PENDING", "PAID"] } } })).toBe(1);
  });

  it("is refused to a second person while the first is paying, and given once that order has ended", async () => {
    const c = await code({ maxRedemptions: 1 });
    const [a, b] = [await buyer(), await buyer()];
    const first = await pay(a, c.code);
    expect(first.checkoutUrl).toMatch(/^https:\/\/pay\.test/);
    expect((await pay(b, c.code)).error).toBe("coupon_used_up");
    await db.order.update({ where: { id: first.orderId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await pay(b, c.code)).orderId).toBeTruthy();
  });

  it("leads back to the same payment when the person returns with the same cart", async () => {
    const c = await code({});
    const u = await buyer();
    const [first, again] = [await pay(u, c.code), await pay(u, c.code)];
    expect(again).toEqual(first);
  });

  it("settles the order instead when it was already paid", async () => {
    vi.unstubAllGlobals();
    const { intents } = fakeZiina();
    const c = await code({});
    const u = await buyer();
    const first = await pay(u, c.code);
    const { gatewayOrderId } = await db.order.findUniqueOrThrow({ where: { id: first.orderId } });
    intents[gatewayOrderId!] = { ...(intents[gatewayOrderId!] as object), status: "completed" };
    const again = await pay(u, c.code);
    expect(again.checkoutUrl).toContain(`/checkout/result?order=${first.orderId}`);
    expect(await statusOf(first.orderId!)).toBe("PAID");
    expect((await pay(u, c.code)).error).toBe("coupon_used_by_you");
  });

  it("gives a free order to one person only", async () => {
    const c = await code({ percentOff: 100, maxRedemptions: 1, perUser: 5 });
    const people = [await buyer(), await buyer(), await buyer()];
    await together(3, (i) => pay(people[i], c.code));
    expect(await db.order.count({ where: { couponId: c.id, status: "PAID" } })).toBe(1);
  });

  it("asks Ziina to close the link when the hold on the code ends", async () => {
    vi.unstubAllGlobals();
    const { made } = fakeZiina();
    const c = await code({});
    const u = await buyer();
    const { orderId } = await pay(u, c.code);
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(Number(made[0].expiry)).toBeGreaterThan(Date.now() + 30 * 60_000);
    expect(Number(made[0].expiry)).toBeLessThan(order.expiresAt!.getTime());
    await pay(await buyer());
    expect(made[1].expiry).toBeUndefined();
  });

  it("still sells when Ziina does not accept a closing time", async () => {
    const ziina = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => (String(init?.body).includes('"expiry"') ? new Response("bad expiry", { status: 400 }) : ziina(url, init)));
    expect((await pay(await buyer(), (await code({})).code)).checkoutUrl).toMatch(/^https:\/\/pay\.test/);
  });

  it("offers a referral reward again only on the cart it is already held for", async () => {
    const u = await buyer();
    const c = await db.coupon.create({ data: { code: `RW-${randomUUID().slice(0, 8)}`.toUpperCase(), percentOff: 5, funding: "PLATFORM", ownerId: u.id, perUser: 1, maxRedemptions: 1 } });
    const { skuId } = await db.orderItem.findFirstOrThrow({ where: { order: { id: (await orderFor(u.id, { couponId: c.id })).id } } });
    expect((await findReward(u.id, new Date(), [skuId]))?.id).toBe(c.id);
    expect(await findReward(u.id, new Date(), ["another-package"])).toBeNull();
  });

  it("does not stand in the way of a different cart without the code", async () => {
    const u = await buyer();
    await pay(u, (await code({})).code);
    expect((await pay(u)).checkoutUrl).toMatch(/^https:\/\/pay\.test/);
  });
});

describe("closing an account with a payment open", () => {
  const start = async (status: string | "down") => {
    const u = await person();
    const o = await orderFor(u.id);
    vi.unstubAllGlobals();
    fakeZiina({ [o.gatewayOrderId!]: status === "down" ? "down" : { id: o.gatewayOrderId, status, amount: 40_000, currency_code: "AED" } });
    return { u, o };
  };
  const deleted = async (id: string) => !!(await db.user.findUniqueOrThrow({ where: { id } })).deletedAt;

  it.each(["pending", "requires_user_action", "down"])("waits while the payment is %s", async (status) => {
    const { u } = await start(status);
    await expect(eraseAccount(u.id)).rejects.toThrow("payment_open");
    expect(await deleted(u.id)).toBe(false);
  });

  it("waits when the payment turns out to be done, and the course is open", async () => {
    const { u, o } = await start("completed");
    await expect(eraseAccount(u.id)).rejects.toThrow("payment_open");
    expect(await deleted(u.id)).toBe(false);
    expect(await statusOf(o.id)).toBe("PAID");
    expect(await openGrants(o.id)).toBe(1);
    await eraseAccount(u.id);
    expect(await deleted(u.id)).toBe(true);
  });

  it("goes ahead when nothing was paid, and a payment made after that is kept for the owner to refund", async () => {
    const { u, o } = await start("requires_payment_instrument");
    await eraseAccount(u.id);
    expect(await deleted(u.id)).toBe(true);
    expect(await statusOf(o.id)).toBe("EXPIRED");
    vi.unstubAllGlobals();
    fakeZiina({ [o.gatewayOrderId!]: { id: o.gatewayOrderId, status: "completed", amount: 40_000, currency_code: "AED" } });
    await syncPaymentIntent(o);
    expect(await statusOf(o.id)).toBe("PAID");
    expect(await db.entitlement.count({ where: { orderId: o.id } })).toBe(0);
    expect(await db.siteLog.count({ where: { source: "payment.closed_account", level: "ERROR", meta: { path: ["orderId"], equals: o.id } } })).toBe(1);
  });

  it("never leaves a paid order without either the course or a note, when both happen together", async () => {
    for (let i = 0; i < 8; i++) {
      const { u, o } = await start("requires_payment_instrument");
      await Promise.allSettled([eraseAccount(u.id), applyPaymentOutcome(o.id, `t:${randomUUID()}`, paid, {})]);
      expect(await statusOf(o.id)).toBe("PAID");
      const noted = await db.siteLog.count({ where: { source: "payment.closed_account", meta: { path: ["orderId"], equals: o.id } } });
      expect([await deleted(u.id), noted, await openGrants(o.id)]).toEqual((await deleted(u.id)) ? [true, 1, 0] : [false, 0, 1]);
    }
  });
});
