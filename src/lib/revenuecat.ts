import { Prisma } from "@/generated/prisma/client";
import { appTierById, storeProceeds } from "@/lib/app-price";
import { db } from "@/lib/db";
import { logWarn } from "@/lib/log-error";
import { applyPaymentOutcome, revokeOrder } from "@/lib/payments";

/** The fields of a RevenueCat webhook event this site reads (https://www.revenuecat.com/docs/integrations/webhooks). */
export type RcEvent = {
  id: string;
  type: string;
  app_user_id: string;
  product_id?: string | null;
  store?: string | null;
  environment?: string | null;
  transaction_id?: string | null;
  tax_percentage?: number | null;
  commission_percentage?: number | null;
  cancel_reason?: string | null;
  subscriber_attributes?: Record<string, { value?: string | null } | undefined> | null;
};

export type RcResult = "granted" | "replay" | "revoked" | "ignored" | "unmatched";

/** The app sets this customer attribute to the order id right before it opens the store's payment sheet. */
export const ORDER_ATTRIBUTE = "dhirwa_order";
const MATCH_WINDOW_MS = 60 * 60 * 1000;

const gatewayOf = (store: string | null | undefined) => (store === "APP_STORE" ? "APPLE" : store === "PLAY_STORE" ? "GOOGLE" : null);

/**
 * Applies one RevenueCat event. A one-time purchase (NON_RENEWING_PURCHASE) pays the pending Apple/Google order it was
 * bought for; a CANCELLATION of one (the store refunded it) takes the access back. Every outcome is idempotent, so
 * RevenueCat's retries are harmless. Sandbox purchases (App Review, test accounts) grant access but write no money rows.
 */
export async function handleRevenueCatEvent(event: RcEvent): Promise<RcResult> {
  if (event.type === "NON_RENEWING_PURCHASE") return purchase(event);
  if (event.type === "CANCELLATION") return refund(event);
  return "ignored";
}

async function purchase(event: RcEvent): Promise<RcResult> {
  const tier = appTierById(event.product_id ?? "");
  const gateway = gatewayOf(event.store);
  if (!tier || !gateway) {
    await logWarn("payment.store_unknown", "store purchase for an unknown product or store", { meta: { eventId: event.id, product: event.product_id, store: event.store } });
    return "ignored";
  }

  // The order the app created for this purchase: by the attribute it set, else the newest pending one for this product.
  const attr = event.subscriber_attributes?.[ORDER_ATTRIBUTE]?.value ?? null;
  const order =
    (attr ? await db.order.findFirst({ where: { id: attr, userId: event.app_user_id, gateway } }) : null) ??
    (await db.order.findFirst({
      where: {
        userId: event.app_user_id,
        gateway,
        status: "PENDING",
        gatewayOrderId: { startsWith: `${tier.productId}:` },
        createdAt: { gt: new Date(Date.now() - MATCH_WINDOW_MS) },
      },
      orderBy: { createdAt: "desc" },
    }));
  // The product must be the one this order was priced at; anything else is a mismatch, not a payment for it.
  if (!order || order.total !== tier.price) {
    await logWarn("payment.orphan", "a store purchase matched no pending order", { level: "ERROR", userId: event.app_user_id, meta: { eventId: event.id, product: tier.productId, attr } });
    return "unmatched";
  }
  if (order.status === "PAID") return "replay";
  if (order.status === "REFUNDED") {
    // The purchase that was refunded, told again, is nothing new. Another purchase on a refunded order needs the owner.
    if (order.gatewayOrderId === `rc:${event.transaction_id}`) return "replay";
    await logWarn("payment.orphan", "a store purchase names an order that is already refunded", { level: "ERROR", userId: event.app_user_id, meta: { eventId: event.id, orderId: order.id } });
    return "unmatched";
  }

  // What the store kept, when it says (fractions); otherwise the order keeps the 5% VAT + 15% estimate.
  const fee =
    typeof event.tax_percentage === "number" && typeof event.commission_percentage === "number"
      ? order.total - storeProceeds(order.total, event.tax_percentage, event.commission_percentage)
      : order.gatewayFee;
  try {
    await db.order.update({
      where: { id: order.id },
      // The store transaction id, kept unique, is how its refund finds this order later.
      data: { gatewayFee: fee, gatewayFeeSource: "STORE", ...(event.transaction_id ? { gatewayOrderId: `rc:${event.transaction_id}` } : {}) },
    });
  } catch (e) {
    // The same store transaction already paid another order: never grant twice for one payment.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "replay";
    throw e;
  }
  const applied = await applyPaymentOutcome(
    order.id,
    `rc:${event.id}`,
    { kind: "paid", amount: order.total + order.vat, currency: order.currency },
    event,
    { ledger: event.environment !== "SANDBOX" },
  );
  return applied ? "granted" : "replay";
}

async function refund(event: RcEvent): Promise<RcResult> {
  if (!event.transaction_id) return "ignored";
  const order = await db.order.findUnique({ where: { gatewayOrderId: `rc:${event.transaction_id}` }, select: { id: true, userId: true } });
  if (!order || order.userId !== event.app_user_id) return "ignored";
  const done = await revokeOrder(order.id, { revenuecat: event.id, store: event.store, reason: event.cancel_reason ?? null });
  return done ? "revoked" : "replay";
}
