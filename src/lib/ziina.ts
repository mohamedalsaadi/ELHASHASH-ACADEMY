// Ziina (UAE) hosted checkout. The payer is sent to Ziina's page; we never see card data.
// Amounts are in the same minor units the app stores.

import { db } from "@/lib/db";
import { ziinaTestMode } from "@/lib/gateway";
import { applyPaymentOutcome } from "@/lib/payments";
import { refundIdFor } from "@/lib/ziina-format";
import { logWarn } from "@/lib/log-error";

const BASE = "https://api-v2.ziina.com/api";

function authKey(): string {
  const key = process.env.ZIINA_API_KEY;
  if (!key) throw new Error("ZIINA_API_KEY is not set");
  return key;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${authKey()}`, "content-type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`ziina ${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

export type Intent = {
  id: string;
  status: string;
  amount: number;
  currency_code: string;
  redirect_url?: string;
  /** Why Ziina refused the last attempt, when it did. */
  latest_error?: { message: string; code: string };
  card_details?: { card_brand?: string; card_funding_type?: string; card_country_code?: string; card_issuer?: string };
  /** What Ziina kept, in the same minor units. Optional in Ziina's schema, so it can be absent. */
  fee_amount?: number;
};

/** Stores the fee Ziina reports on a completed intent. Never overwrites a figure the owner typed. */
export async function recordIntentFee(orderId: string, intent: Pick<Intent, "fee_amount">) {
  if (typeof intent.fee_amount !== "number" || !Number.isInteger(intent.fee_amount) || intent.fee_amount < 0) return false;
  const { count } = await db.order.updateMany({
    where: { id: orderId, OR: [{ gatewayFee: null }, { gatewayFeeSource: "GATEWAY" }] },
    data: { gatewayFee: intent.fee_amount, gatewayFeeSource: "GATEWAY" },
  });
  return count === 1;
}

export async function createIntent(input: {
  amount: number;
  message?: string;
  successUrl: string;
  cancelUrl: string;
  /** After this moment Ziina no longer takes a payment on the link. */
  expiresAt?: Date;
}): Promise<{ id: string; redirectUrl: string }> {
  // A test intent completes without money; never let one be created on production.
  if (process.env.ZIINA_TEST === "1" && !ziinaTestMode()) throw new Error("ziina_test_in_production");

  const create = (expiry?: string) =>
    call<Intent>("/payment_intent", {
      method: "POST",
      body: JSON.stringify({
        amount: input.amount,
        currency_code: "AED",
        message: input.message?.slice(0, 100),
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        failure_url: input.successUrl,
        test: ziinaTestMode() || undefined,
        expiry,
      }),
    });
  // Ziina takes the time as text, in milliseconds. A sale is worth more than the closing time, so if Ziina ever refuses
  // it the link is made without one and the owner is told.
  const intent = await create(input.expiresAt && String(input.expiresAt.getTime())).catch(async (e) => {
    if (!input.expiresAt || !/payment_intent 4\d\d/.test(String(e))) throw e;
    await logWarn("payment.link_expiry", "Ziina refused the closing time on a payment link; the link was made without one", { level: "ERROR", meta: { error: String(e).slice(0, 200) } });
    return create();
  });
  if (!intent.id || !intent.redirect_url) throw new Error("ziina_intent_incomplete");
  return { id: intent.id, redirectUrl: intent.redirect_url };
}

export function fetchIntent(id: string): Promise<Intent> {
  return call<Intent>(`/payment_intent/${encodeURIComponent(id)}`);
}

/**
 * Fetches the intent from Ziina and settles the order from that answer, never from a webhook
 * body. Safe to call from both the result page and the webhook: the event id makes it a no-op
 * the second time. Returns null when the order has no intent yet.
 */
export async function syncPaymentIntent(order: {
  id: string;
  gatewayOrderId: string | null;
  total: number;
  vat: number;
  currency: string;
}) {
  if (!order.gatewayOrderId) return null;
  const intent = await fetchIntent(order.gatewayOrderId);
  const eventId = `ziina:${intent.id}:${intent.status}`;

  if (intent.status === "completed") {
    const payable = order.total + order.vat;
    if (intent.amount !== payable || intent.currency_code.toUpperCase() !== order.currency) {
      // Never settle a mismatched amount; the owner can still mark it paid by hand.
      console.error("[ziina] amount mismatch", {
        order: order.id,
        intent: intent.id,
        intentAmount: intent.amount,
        payable,
        currency: intent.currency_code,
      });
      await logWarn("payment.mismatch", "completed Ziina payment does not match the order amount or currency, order not settled", {
        level: "ERROR",
        meta: { orderId: order.id, intentId: intent.id, intentAmount: intent.amount, payable, intentCurrency: intent.currency_code, orderCurrency: order.currency },
      });
      return { intent, mismatch: true as const };
    }
    await applyPaymentOutcome(order.id, eventId, { kind: "paid", amount: intent.amount, currency: order.currency }, intent);
    // A fee failure must never undo a settled payment; the Books page can sync it later.
    await recordIntentFee(order.id, intent).catch((e) => console.error("[ziina] fee not recorded", order.id, e));
  } else if (intent.status === "failed") {
    await applyPaymentOutcome(order.id, eventId, { kind: "failed" }, intent);
  } else if (intent.status === "canceled") {
    await applyPaymentOutcome(order.id, eventId, { kind: "expired" }, intent);
  }
  return { intent, mismatch: false as const };
}

export async function refundIntent(input: { orderId: string; paymentIntentId: string; amount: number }) {
  return call<{ id: string; status: string }>("/refund", {
    method: "POST",
    body: JSON.stringify({
      id: refundIdFor(input.orderId),
      payment_intent_id: input.paymentIntentId,
      amount: input.amount,
      currency_code: "AED",
      test: ziinaTestMode() || undefined,
    }),
  });
}

// ponytail: a soft, race-prone cap check for the Professional tier, not enforcement.
export async function ziinaCapReached(payable: number, now = new Date()): Promise<boolean> {
  const capMinor = Number(process.env.ZIINA_MONTHLY_CAP_AED ?? 50000) * 100;
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const rows = await db.order.findMany({
    where: { gateway: "ZIINA", status: "PAID", paidAt: { gte: monthStart } },
    select: { total: true, vat: true },
  });
  const mtd = rows.reduce((sum, o) => sum + o.total + o.vat, 0);
  return mtd + payable > capMinor;
}
