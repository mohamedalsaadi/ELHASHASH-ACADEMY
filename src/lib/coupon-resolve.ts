import { couponState, normalizeCode, CODE_RE } from "./coupons";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

/** How long a payment link made with a code can be paid. */
export const CODE_LINK_MS = 60 * 60_000;
/** The unpaid order holds the code a little longer, so a payment made in the last minute is still counted. */
export const CODE_HOLD_MS = CODE_LINK_MS + 15 * 60_000;

/** Orders that take up one use of a code: paid ones, and unpaid ones whose payment link is still open. */
const usesOf = (couponId: string, now: Date) => ({
  couponId,
  OR: [{ status: "PAID" as const }, { status: "PENDING" as const, expiresAt: { gt: now } }],
});

/**
 * Checks the limits again while holding the code's row, inside the transaction that creates the order. Two checkouts
 * that arrive together go one after the other here, so a code is never given out more often than it allows.
 */
export async function claimCoupon(trx: Prisma.TransactionClient, couponId: string, userId: string, now = new Date()) {
  await trx.$queryRaw`SELECT 1 FROM "Coupon" WHERE id = ${couponId} FOR UPDATE`;
  const coupon = await trx.coupon.findUniqueOrThrow({ where: { id: couponId } });
  const uses = usesOf(couponId, now);
  return couponState(coupon, await trx.order.count({ where: uses }), await trx.order.count({ where: { ...uses, userId } }), now);
}

/** This person's own unfinished orders with the code, newest first. */
export const openOrdersWith = (couponId: string, userId: string, now = new Date()) =>
  db.order.findMany({
    where: { couponId, userId, status: "PENDING", expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
    include: { items: { select: { skuId: true } } },
  });

export const sameSkus = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** A first answer for the checkout page. The limits are checked for good when the order is created (claimCoupon). */
export async function resolveCoupon(codeInput: string, userId: string, now = new Date()) {
  const code = normalizeCode(codeInput);
  if (!CODE_RE.test(code)) return { ok: false as const, reason: "invalid" as const };
  const coupon = await db.coupon.findUnique({ where: { code } });
  if (!coupon) return { ok: false as const, reason: "invalid" as const };
  // A reward coupon belongs to one account; sharing the code must not move the reward.
  if (coupon.ownerId && coupon.ownerId !== userId) return { ok: false as const, reason: "invalid" as const };

  const [paidTotal, paidByUser] = await Promise.all([
    db.order.count({ where: { couponId: coupon.id, status: "PAID" } }),
    db.order.count({ where: { couponId: coupon.id, userId, status: "PAID" } }),
  ]);
  const state = couponState(coupon, paidTotal, paidByUser, now);
  return state === "ok" ? { ok: true as const, coupon } : { ok: false as const, reason: state };
}
