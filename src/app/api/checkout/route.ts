import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { platformOf } from "@/lib/app-platform";
import { currentSrc, logEvent } from "@/lib/analytics";
import { priceSkus } from "@/lib/checkout";
import { isMinor } from "@/lib/age";
import { profileIncomplete } from "@/lib/profile";
import { resolveBeneficiary } from "@/lib/checkout-beneficiary";
import { CONSENT_VERSION } from "@/lib/live-rules";
import { cookies } from "next/headers";
import { REFERRAL_COOKIE, resolveDiscount, resolveReferral } from "@/lib/referral";
import { autoReward } from "@/lib/referral-reward";
import { db } from "@/lib/db";
import { findUserByPhone } from "@/lib/user-phone";
import { taxConfigFor, vatFor } from "@/lib/tax";
import { activeGateway, stripeTestKeyInProduction, stripeUnitAmount, type Method } from "@/lib/gateway";
import { createIntention } from "@/lib/paymob";
import { getFinanceConfig } from "@/lib/platform-settings";
import { applyPaymentOutcome } from "@/lib/payments";
import { applyFundedCoupon, effectivePrice, PricingError } from "@/lib/pricing-engine";
import { TERMS_VERSION } from "@/lib/legal";
import { isLimited, recordAttempt } from "@/lib/rate-limit";
import { checkoutSchema } from "@/lib/schemas/checkout";
import { stripe } from "@/lib/stripe";
import { createIntent, ziinaCapReached } from "@/lib/ziina";
import { logError, logWarn } from "@/lib/log-error";

// Kiosk orders wait for cash; after this window the reference is treated as expired.
const PENDING_TTL_MS = 72 * 60 * 60 * 1000;
// Stripe allows a Checkout Session to live 30 minutes to 24 hours.
const STRIPE_TTL_S = 60 * 60;

type ReferralDiscount = Extract<Awaited<ReturnType<typeof resolveDiscount>>, { ok: true; kind: "referral" }>;

export async function POST(req: Request) {
  // The store apps are learn-only: nothing is sold inside them (App Store 3.1.1, Google Play payments policy).
  if (platformOf(req.headers.get("user-agent"))) return NextResponse.json({ error: "not_in_app" }, { status: 403 });
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  // Every request creates an order and a live gateway intent, and scans the month's paid orders.
  if (await isLimited(`checkout:${session.user.id}`, 10, 3_600_000)) {
    await logWarn("ratelimit.checkout", "checkout limit hit (10 per hour)", { userId: session.user.id, sample: 600_000 });
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    await logWarn("payment.checkout_invalid", "checkout body failed validation", { userId: session.user.id, sample: 600_000 });
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
  await recordAttempt(`checkout:${session.user.id}`);
  const { skuIds, method, locale, coupon, forStudentId, forStudentPhone, guardianAttestation } = parsed.data;

  // A parent learns nothing themselves: they buy for a student and only for one. A linked child is the
  // usual path; a registered student found by phone is the gift path, where paying grants access but
  // never visibility (that still needs the student's own six-digit code).
  let linkedStudentIds: string[] = [];
  let studentIdByPhone: string | null = null;
  if (session.user.role === "PARENT") {
    if (forStudentId) {
      const link = await db.parentLink.findUnique({
        where: { parentId_studentId: { parentId: session.user.id, studentId: forStudentId } },
        select: { studentId: true },
      });
      linkedStudentIds = link ? [link.studentId] : [];
    } else if (forStudentPhone) {
      const student = await findUserByPhone(forStudentPhone);
      studentIdByPhone = student?.role === "STUDENT" ? student.id : null;
    }
  }
  const beneficiary = resolveBeneficiary({
    role: session.user.role,
    buyerId: session.user.id,
    forStudentId,
    forStudentPhone,
    guardianAttestation,
    linkedStudentIds,
    studentIdByPhone,
  });
  if (!beneficiary.ok) return NextResponse.json({ error: beneficiary.error }, { status: 400 });
  const beneficiaryId = beneficiary.beneficiaryId;
  const beneficiaryDeclaredAt = beneficiary.declaredAt;

  // A minor pays only after a guardian verifies. A parent purchase is the guardian acting, so it
  // records the verification on the student's consent row instead of asking for a second email.
  if (session.user.role === "STUDENT") {
    const student = await db.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, phone: true, gradeId: true, dateOfBirth: true, guardianConsent: { select: { verifiedAt: true } } },
    });
    // No birth date yet reads as an adult, so an unfinished profile must not reach the guardian check below.
    if (student && profileIncomplete(student)) return NextResponse.json({ error: "profile_incomplete" }, { status: 403 });
    if (isMinor(student?.dateOfBirth) && !student?.guardianConsent?.verifiedAt) {
      return NextResponse.json({ error: "guardian_required" }, { status: 400 });
    }
  }
  // Only a ParentLink (declaredAt null) proves the guardian; a phone gift is just a typed number.
  if (session.user.role === "PARENT" && beneficiaryId && beneficiaryDeclaredAt === null) {
    const parent = await db.user.findUnique({ where: { id: session.user.id }, select: { name: true } });
    await db.guardianConsent.upsert({
      where: { studentId: beneficiaryId },
      create: {
        studentId: beneficiaryId,
        parentId: session.user.id,
        guardianName: parent?.name ?? "Guardian",
        source: "PARENT",
        rulesVersion: CONSENT_VERSION,
        verifiedAt: new Date(),
      },
      update: {},
    });
    await db.guardianConsent.updateMany({
      where: { studentId: beneficiaryId, verifiedAt: null },
      data: { verifiedAt: new Date() },
    });
  }

  let result;
  try {
    result = await priceSkus(skuIds);
  } catch (e) {
    if (e instanceof PricingError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
  const { skus, missing, now } = result;
  if (missing) return NextResponse.json({ error: "sku_unavailable" }, { status: 400 });

  // The local price is the buyer's reference. It is copied onto the line so the receipt still shows
  // what they saw after a later price edit.
  const displayOf = (skuId: string) => {
    const sku = skus.get(skuId);
    if (!sku) return { displayPrice: null, displayCurrency: null };
    const list = effectivePrice(sku, now);
    if (sku.currency !== "AED" || (sku.aedPrice != null && sku.aedPrice !== list)) {
      return { displayPrice: list, displayCurrency: sku.currency };
    }
    return { displayPrice: null, displayCurrency: null };
  };

  // The code is resolved again here, never trusted from the browser. A platform-funded discount (a coupon
  // or the referral reward) leaves teacher pay calculated on the pre-discount line.
  const cfg = await getFinanceConfig();
  let priced = result.priced;
  let couponId: string | null = null;
  // A teacher-funded code: the part of each line it took off is the teacher's alone to bear (OrderItem.teacherDiscount).
  let teacherFunded = false;
  let referral: ReferralDiscount | null = null;
  if (coupon) {
    const resolved = await resolveDiscount(coupon, session.user.id, beneficiaryId);
    if (!resolved.ok) return NextResponse.json({ error: `coupon_${resolved.reason}` }, { status: 400 });
    try {
      if (resolved.kind === "referral") {
        // The friend gets nothing off; the sender is rewarded once this order is paid.
        referral = resolved;
      } else {
        priced = applyFundedCoupon(priced, resolved.coupon, (skuId) => skus.get(skuId)?.courseId ?? null, cfg.platformShareBp);
        couponId = resolved.coupon.id;
        teacherFunded = resolved.coupon.funding === "TEACHER";
      }
    } catch (e) {
      if (e instanceof PricingError) return NextResponse.json({ error: e.message === "coupon_course" ? "coupon_course" : "coupon_currency" }, { status: 400 });
      throw e;
    }
  }

  // An invitation link remembers the sender for 30 days, so the friend needs no code. An ineligible friend
  // (already a customer, or the sender's own family) is simply not credited.
  if (!referral) {
    const remembered = (await cookies()).get(REFERRAL_COOKIE)?.value;
    if (remembered) {
      const r = await resolveReferral(remembered, session.user.id, beneficiaryId);
      if (r.ok) referral = r;
    }
  }

  // The referral reward applies by itself: one course, and only when nothing else discounts the order.
  if (!couponId) {
    const reward = await autoReward(session.user.id, priced, skus, cfg.platformShareBp, now);
    if (reward?.kind === "applied") {
      priced = reward.priced;
      couponId = reward.coupon.id;
    }
  }

  // VAT is added on top of what the buyer actually pays, at the course market's rate.
  const tax = await taxConfigFor(result.countryCode);
  const vat = vatFor(priced.total, tax);
  const payable = priced.total + vat;

  // A 100% code leaves nothing for a gateway to charge; such an order is completed below without one.
  const free = payable === 0;
  const active = free ? { gateway: "MANUAL" as const, methods: [] as Method[] } : activeGateway(priced.currency);
  if (!active) return NextResponse.json({ error: "payments_unavailable" }, { status: 400 });
  const { gateway, methods } = active;
  if (!free && !methods.includes(method)) return NextResponse.json({ error: "method_unavailable" }, { status: 400 });
  // Ziina's Professional tier caps monthly receipts; refuse rather than fall back to test Stripe.
  if (gateway === "ZIINA" && (await ziinaCapReached(payable))) {
    return NextResponse.json({ error: "cap_reached" }, { status: 409 });
  }

  const user = await db.user.findUniqueOrThrow({ where: { id: session.user.id } });
  // What the gateway charges for a line: the pre-platform-discount net minus the funded part.
  const net = (l: (typeof priced.lines)[number]) => l.price - l.discount - l.couponDiscount - l.platformDiscount;
  const order = await db.$transaction(async (trx) => {
    const created = await trx.order.create({
      data: {
        userId: user.id,
        beneficiaryId,
        beneficiaryDeclaredAt,
        // The buyer accepted the terms by pressing Pay; record which text was in force.
        termsVersion: TERMS_VERSION,
        termsAcceptedAt: new Date(),
        gateway,
        method: free ? null : method,
        currency: priced.currency,
        subtotal: priced.subtotal,
        discount: priced.discount,
        platformDiscount: priced.platformDiscount,
        total: priced.total,
        vat,
        vatRateBp: vat > 0 ? tax.vatRateBp : 0,
        taxCountryCode: tax.taxCountryCode,
        couponId,
        expiresAt: free ? null : new Date(Date.now() + (gateway === "STRIPE" ? STRIPE_TTL_S * 1000 : PENDING_TTL_MS)),
        // price stays pre-referral so teacher pay is calculated the same way as any other sale.
        items: {
          create: priced.lines.map((l) => ({
            skuId: l.skuId,
            price: l.price - l.discount - l.couponDiscount,
            platformDiscount: l.platformDiscount,
            teacherDiscount: teacherFunded ? l.couponDiscount : 0,
            ...displayOf(l.skuId),
          })),
        },
      },
    });
    if (referral) {
      const existing = await trx.referral.findUnique({ where: { referredUserId: user.id }, select: { id: true, status: true } });
      if (!existing) {
        await trx.referral.create({
          data: {
            codeId: referral.code.id,
            referrerId: referral.referrerId,
            referredUserId: user.id,
            referredOrderId: created.id,
            currency: priced.currency,
            discount: 0,
          },
        });
      } else if (existing.status === "PENDING") {
        // An abandoned checkout reuses its pending attribution instead of blocking the family forever.
        await trx.referral.update({
          where: { id: existing.id },
          data: { codeId: referral.code.id, referredOrderId: created.id, currency: priced.currency, discount: 0 },
        });
      }
    }
    return created;
  });

  await logEvent({
    name: "checkout_started",
    userId: user.id,
    courseId: skus.get(priced.lines[0]?.skuId ?? "")?.courseId ?? null,
    props: { gateway, currency: priced.currency, lines: priced.lines.length, amount: payable, src: await currentSrc() },
  });

  const origin = process.env.APP_URL || new URL(req.url).origin;
  const resultUrl = `${origin}/${locale}/checkout/result?order=${order.id}`;

  if (free) {
    // Record the zero payment through the same path as a webhook, so entitlements are granted exactly once.
    await applyPaymentOutcome(order.id, `free:${order.id}`, { kind: "paid", amount: 0, currency: priced.currency }, { free: true, couponId });
    return NextResponse.json({ orderId: order.id, checkoutUrl: resultUrl });
  }

  // Zero-value lines are dropped: Stripe rejects a zero unit amount, and the sum is still the order total.
  const items = priced.lines
    .map((l) => {
      const sku = skus.get(l.skuId)!;
      const name = sku.liveSession ?? sku.lesson ?? sku.course;
      return { name: `${locale === "ar" ? name.titleAr : name.titleEn} (${sku.accessType})`, amountCents: net(l) };
    })
    .filter((i) => i.amountCents > 0);
  if (vat > 0) items.push({ name: `VAT (${tax.vatRateBp / 100}%)`, amountCents: vat });

  let checkoutUrl: string;
  let gatewayOrderId: string;
  try {
    if (gateway === "STRIPE") {
      // A test key in production would take fake payments. Refuse rather than pretend.
      if (stripeTestKeyInProduction()) throw new Error("stripe_test_key_in_production");
      const cs = await stripe().checkout.sessions.create({
        mode: "payment",
        client_reference_id: order.id,
        metadata: { orderId: order.id },
        locale: locale === "ar" ? "auto" : "en",
        expires_at: Math.floor(Date.now() / 1000) + STRIPE_TTL_S,
        line_items: items.map((i) => ({
          quantity: 1,
          price_data: { currency: priced.currency.toLowerCase(), unit_amount: stripeUnitAmount(i.amountCents, priced.currency), product_data: { name: i.name } },
        })),
        success_url: resultUrl,
        cancel_url: resultUrl,
      });
      checkoutUrl = cs.url!;
      gatewayOrderId = cs.id;
    } else if (gateway === "ZIINA") {
      const intent = await createIntent({
        amount: payable,
        // Human fallback for support; never parsed as authority.
        message: `Order ${order.id}`,
        successUrl: resultUrl,
        cancelUrl: resultUrl,
      });
      checkoutUrl = intent.redirectUrl;
      gatewayOrderId = intent.id;
    } else {
      const intention = await createIntention({
        amountCents: payable,
        currency: "EGP",
        method,
        specialReference: order.id,
        customer: { name: user.name, phone: user.phone ?? "", email: user.email },
        items,
        notificationUrl: `${origin}/api/webhooks/paymob`,
        redirectionUrl: resultUrl,
      });
      checkoutUrl = intention.checkoutUrl;
      gatewayOrderId = intention.intentionId;
    }
  } catch (e) {
    await db.order.update({ where: { id: order.id }, data: { status: "FAILED" } });
    console.error(e);
    await logError("payment.gateway", e, { message: `${gateway} intent create failed`, userId: session.user.id, meta: { orderId: order.id, gateway } });
    return NextResponse.json({ error: "gateway_unavailable" }, { status: 502 });
  }

  // Kept apart from creation: a provider that does not echo our order id (Ziina) would leave a
  // real payment orphaned if this write failed and we marked the order FAILED.
  try {
    await db.order.update({ where: { id: order.id }, data: { gatewayOrderId } });
  } catch {
    try {
      await db.order.update({ where: { id: order.id }, data: { gatewayOrderId } });
    } catch {
      console.error("[checkout] gatewayOrderId write failed", { orderId: order.id, gatewayOrderId });
      // The customer may pay for an order we cannot match: the worst silent failure on the site.
      await logWarn("payment.orphan", "gateway payment created but its id was not saved on the order", { level: "ERROR", userId: session.user.id, meta: { orderId: order.id, gatewayOrderId, gateway } });
    }
  }
  return NextResponse.json({ orderId: order.id, checkoutUrl });
}
