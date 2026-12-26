import { db } from "@/lib/db";
import { logError, logWarn } from "@/lib/log-error";
import { applyPaymentOutcome } from "@/lib/payments";
import { syncPaymentIntent } from "@/lib/ziina";

const DAY = 86_400_000;
/** Enough for any night so far, and inside the minute the job may run, one slow answer included. What is left waits for the next night. */
const BUDGET_MS = 30_000;

/**
 * Asks Ziina about every order that is not settled here, so a payment counts even when the customer never came back and
 * Ziina's message was lost. An order marked failed or expired is asked about for three days more, because its link can
 * still have been paid. An unpaid order whose time is over is closed.
 */
export async function reconcilePayments(now = new Date()) {
  const done = { checked: 0, recovered: 0, expired: 0 };
  if (!process.env.ZIINA_API_KEY) return done;
  const orders = await db.order.findMany({
    where: {
      gateway: "ZIINA",
      gatewayOrderId: { not: null },
      OR: [
        // The customer may still be on the payment page of a newer one.
        { status: "PENDING", createdAt: { lt: new Date(now.getTime() - 15 * 60_000) } },
        { status: { in: ["FAILED", "EXPIRED"] }, createdAt: { gt: new Date(now.getTime() - 3 * DAY) } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 300,
  });
  const started = Date.now();
  for (const order of orders) {
    if (Date.now() - started > BUDGET_MS) break;
    try {
      const result = await syncPaymentIntent(order);
      done.checked++;
      if (!result || result.mismatch) continue;
      if (result.intent.status === "completed") {
        done.recovered++;
        await logWarn("payment.recovered", "a paid order had not been settled; the nightly check opened the course", { meta: { orderId: order.id, was: order.status } });
      } else if (order.status === "PENDING" && result.intent.status === "requires_payment_instrument" && order.expiresAt && order.expiresAt < now) {
        await applyPaymentOutcome(order.id, `expired:${order.id}`, { kind: "expired" }, { nightly: true });
        done.expired++;
      }
    } catch (e) {
      await logError("payment.reconcile", e, { message: "the nightly check could not ask Ziina about an order", sample: 3_600_000, meta: { orderId: order.id } });
    }
  }
  return done;
}
