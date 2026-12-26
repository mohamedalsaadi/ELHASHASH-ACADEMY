// What an order can and cannot become, against a real database.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, fakeZiina, orderFor, person, together } from "./helpers";

const h = vi.hoisted(() => ({ user: null as null | { id: string; role: string; name: string } }));
vi.mock("@/auth", () => ({ auth: async () => (h.user ? { user: h.user } : null), signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { applyPaymentOutcome, revokeOrder } from "@/lib/payments";
import { markOrderPaid } from "@/app/[locale]/admin/actions";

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
