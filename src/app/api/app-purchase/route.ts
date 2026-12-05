import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { currentSrc, logEvent } from "@/lib/analytics";
import { platformOf } from "@/lib/app-platform";
import { appTierFor, REFUND_LIMIT, storeProceeds } from "@/lib/app-price";
import { checkBuyer } from "@/lib/checkout-buyer";
import { priceSkus } from "@/lib/checkout";
import { db } from "@/lib/db";
import { TERMS_VERSION } from "@/lib/legal";
import { aedPriceOf, PricingError } from "@/lib/pricing-engine";
import { isLimited, recordAttempt } from "@/lib/rate-limit";

// The store sheet is shown at once; an order not paid within this window is left to expire.
const PENDING_TTL_MS = 60 * 60 * 1000;

const body = z.object({
  skuId: z.string().min(1).max(64),
  forStudentId: z.string().max(64).nullish(),
});

/**
 * Starts an in-app purchase: a PENDING Apple/Google order for one SKU at its store tier, and the store product to buy.
 * The app then buys that product through RevenueCat with the order id as a customer attribute; the RevenueCat webhook
 * marks the order paid. Website checkout (Ziina) stays refused inside the apps.
 */
export async function POST(req: Request) {
  const platform = platformOf(req.headers.get("user-agent"));
  if (!platform) return NextResponse.json({ error: "app_only" }, { status: 403 });
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (await isLimited(`app-purchase:${session.user.id}`, 10, 3_600_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  await recordAttempt(`app-purchase:${session.user.id}`);

  // "Buy, watch, refund": after repeated store refunds, no more buying in the apps.
  const refunds = await db.order.count({ where: { userId: session.user.id, gateway: { in: ["APPLE", "GOOGLE"] }, status: "REFUNDED" } });
  if (refunds >= REFUND_LIMIT) return NextResponse.json({ error: "purchases_blocked" }, { status: 403 });

  const buyer = await checkBuyer(session.user, { forStudentId: parsed.data.forStudentId });
  if (!buyer.ok) return NextResponse.json({ error: buyer.error }, { status: buyer.status });

  let priced;
  try {
    priced = await priceSkus([parsed.data.skuId]);
  } catch (e) {
    if (e instanceof PricingError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
  const sku = priced.skus.get(parsed.data.skuId);
  if (priced.missing || !sku) return NextResponse.json({ error: "sku_unavailable" }, { status: 400 });
  const tier = appTierFor(aedPriceOf(sku, priced.now));
  if (!tier) return NextResponse.json({ error: "not_in_app" }, { status: 400 });

  const gateway = platform === "ios" ? "APPLE" : "GOOGLE";
  const order = await db.$transaction(async (trx) => {
    const created = await trx.order.create({
      data: {
        userId: session.user.id,
        beneficiaryId: buyer.beneficiaryId,
        beneficiaryDeclaredAt: buyer.beneficiaryDeclaredAt,
        termsVersion: TERMS_VERSION,
        termsAcceptedAt: new Date(),
        gateway,
        currency: "AED",
        subtotal: tier.price,
        discount: 0,
        platformDiscount: 0,
        total: tier.price,
        // The store is the seller of record and remits the VAT itself.
        vat: 0,
        vatRateBp: 0,
        // Expected cut (VAT + 15%); the webhook replaces it with what the store reports.
        gatewayFee: tier.price - storeProceeds(tier.price),
        gatewayFeeSource: "STORE",
        expiresAt: new Date(Date.now() + PENDING_TTL_MS),
        items: { create: [{ skuId: sku.id, price: tier.price, platformDiscount: 0, teacherDiscount: 0 }] },
      },
    });
    // product:order, so a webhook that lost the order attribute can still find the newest order for that product.
    return trx.order.update({ where: { id: created.id }, data: { gatewayOrderId: `${tier.productId}:${created.id}` } });
  });

  await logEvent({ name: "checkout_started", userId: session.user.id, courseId: sku.courseId, props: { gateway, currency: "AED", lines: 1, amount: tier.price, src: await currentSrc() } });
  return NextResponse.json({ orderId: order.id, productId: tier.productId, appUserId: session.user.id });
}

/** The app polls its own order while the store confirms the payment. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("order") ?? "";
  const order = await db.order.findFirst({ where: { id, userId: session.user.id }, select: { status: true } });
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ status: order.status });
}
