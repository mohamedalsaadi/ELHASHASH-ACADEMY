import { Prisma } from "@/generated/prisma/client";
import { accessEnd, learnerOf } from "@/lib/access";
import { logEvent } from "@/lib/analytics";
import { logError, logWarn } from "@/lib/log-error";
import { db } from "@/lib/db";
import { allocate, issueCreditNote, issueDocument } from "@/lib/documents";
import { DEFAULT_FINANCE, splitLine, type FinanceConfig } from "@/lib/finance";
import { notifyOrderPaid, createNotification } from "@/lib/notify";

export type PaymentOutcome =
  | { kind: "paid"; amount: number; currency: string }
  | { kind: "pending"; kioskRef?: string }
  | { kind: "failed" }
  | { kind: "expired" };

/**
 * Applies one gateway event to an order. Safe to call any number of times, from webhooks
 * or from the result page: the unique eventId drops replays, and the PAID transition is a
 * conditional update, so access is granted exactly once even when two callers race. A refunded order never
 * goes back to PAID: a payment message after that changes nothing and is logged for the owner.
 * Returns false when the event was already recorded.
 */
export async function applyPaymentOutcome(
  orderId: string,
  eventId: string,
  outcome: PaymentOutcome,
  payload: unknown,
  opts: { ledger?: boolean } = {},
): Promise<boolean> {
  let replay = false;
  let afterRefund = false;
  let closedAccount = false;
  // Null unless this call is the one that flipped the order to PAID.
  const paid = await db.$transaction(async (trx) => {
    // The event id is the only unique key in this transaction, so a P2002 from this insert is a replay.
    try {
      await trx.paymentEvent.create({ data: { orderId, gatewayEventId: eventId, payload: payload as Prisma.InputJsonValue } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        replay = true;
        return null;
      }
      throw e;
    }
    const order = await trx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        items: {
          include: {
            sku: { include: { course: { select: { instructorId: true, subjectId: true, gradeId: true } } } },
          },
        },
        referral: { select: { id: true, status: true, referrerId: true } },
      },
    });

    switch (outcome.kind) {
      case "paid": {
        // VAT is charged on top of the net total, so the gateway amount is both.
        const payable = order.total + order.vat;
        if (outcome.amount !== payable || outcome.currency.toUpperCase() !== order.currency) {
          throw new Error(`Amount mismatch on order ${order.id}: got ${outcome.amount} ${outcome.currency}`);
        }
        const paidAt = new Date();
        // Held until this commits, so an account cannot be closed between the payment and the course (lib/erasure).
        const [learner] = await trx.$queryRaw<{ deletedAt: Date | null }[]>`SELECT "deletedAt" FROM "User" WHERE id = ${learnerOf(order)} FOR SHARE`;
        const { count } = await trx.order.updateMany({
          where: { id: order.id, status: { notIn: ["PAID", "REFUNDED"] } },
          data: { status: "PAID", paidAt },
        });
        afterRefund = count === 0 && order.status === "REFUNDED";
        if (count === 1) {
          // The money is real, so the order is paid and in the books. A closed account cannot use a course: the owner refunds it.
          closedAccount = !!learner?.deletedAt;
          if (!closedAccount) await trx.entitlement.createMany({
            data: order.items.map((i) => ({
              userId: learnerOf(order),
              courseId: i.sku.courseId,
              lessonId: i.sku.lessonId,
              liveSessionId: i.sku.liveSessionId,
              accessType: i.sku.accessType,
              term: i.sku.term,
              month: i.sku.month,
              orderId: order.id,
              endsAt: accessEnd(i.sku, paidAt),
            })),
          });

          // One immutable money row per line. Rates are read once and copied onto the row.
          const setting = await trx.platformSetting.findUnique({ where: { id: "singleton" } });
          // The VAT rate comes from the order, not the current settings: a mid-day edit must not
          // rewrite the tax that was actually charged.
          const cfg: FinanceConfig = setting
            ? {
                vatEnabled: order.vatRateBp > 0,
                vatRateBp: order.vatRateBp,
                vatTrn: setting.vatTrn,
                platformShareBp: setting.platformShareBp,
                referralWelcomePercentOff: setting.referralWelcomePercentOff,
                referralRewardPercentOff: setting.referralRewardPercentOff,
                corporateTaxEnabled: setting.corporateTaxEnabled,
                corporateTaxBp: setting.corporateTaxBp,
                sellerLegalName: setting.sellerLegalName,
                sellerAddress: setting.sellerAddress,
                sellerLicenceNo: setting.sellerLicenceNo,
              }
            : { ...DEFAULT_FINANCE, vatEnabled: order.vatRateBp > 0, vatRateBp: order.vatRateBp };
          const vatShares = allocate(order.vat, order.items.map((i) => i.price - i.platformDiscount));
          // In-app purchases: Apple/Google keep VAT and their fee and pay out the rest, so the ledger records only those
          // proceeds and the 30/70 split is taken from them (owner decision 2026-12-05). A store sandbox purchase (App
          // Review, test accounts) grants access but moves no money, so it writes no ledger rows.
          const store = order.gateway === "APPLE" || order.gateway === "GOOGLE";
          const proceeds = store ? allocate(order.total - (order.gatewayFee ?? 0), order.items.map((i) => i.price)) : [];
          const storeCfg: FinanceConfig = { ...cfg, vatEnabled: false, vatRateBp: 0 };
          await trx.ledgerEntry.createMany({
            data: (opts.ledger === false ? [] : order.items).map((i, index) => {
              // price is pre-platform-discount and already net of a shared discount. A teacher-funded discount is added back
              // so the platform share is taken before it; splitLine then charges it to the teacher alone.
              const split = store ? splitLine(proceeds[index] ?? 0, storeCfg) : splitLine(i.price + i.teacherDiscount, cfg, i.platformDiscount, i.teacherDiscount);
              // The order-level VAT is the authority; allocate it so the ledger sums to the cent.
              const vat = store ? 0 : (vatShares[index] ?? 0);
              return {
                kind: "SALE" as const,
                orderId: order.id,
                orderItemId: i.id,
                instructorId: i.sku.course.instructorId,
                courseId: i.sku.courseId,
                subjectId: i.sku.course.subjectId,
                gradeId: i.sku.course.gradeId,
                currency: order.currency,
                gross: split.net + vat,
                vat,
                net: split.net,
                platformFee: split.platformFee,
                instructorNet: split.instructorNet,
                corporateTax: split.corporateTax,
                corporateTaxBp: split.corporateTaxBp,
                instructorPayout: split.instructorPayout,
                platformDiscount: split.platformDiscount,
                vatRateBp: split.vatRateBp,
                platformShareBp: split.platformShareBp,
              };
            }),
            skipDuplicates: true,
          });

          // The referrer's one-time reward is minted exactly once, only after the referred family pays.
          // It has no expiry: it waits until the referrer's next checkout with no other discount (see referral-reward.ts).
          let minted = 0;
          if (order.referral?.status === "PENDING") {
            const rewardPercent = setting?.referralRewardPercentOff ?? 0;
            const { count: rewarded } = await trx.referral.updateMany({
              where: { id: order.referral.id, status: "PENDING" },
              data: { status: "REWARDED", rewardedAt: paidAt },
            });
            if (rewarded === 1 && rewardPercent > 0) {
              const coupon = await trx.coupon.create({
                data: {
                  // Coupon codes are stored and looked up uppercase; a cuid is lowercase.
                  code: `RW-${order.referral.id}`.toUpperCase(),
                  percentOff: rewardPercent,
                  funding: "PLATFORM",
                  ownerId: order.referral.referrerId,
                  perUser: 1,
                  maxRedemptions: 1,
                  active: true,
                },
              });
              await trx.referral.update({ where: { id: order.referral.id }, data: { rewardCouponId: coupon.id } });
              minted = rewardPercent;
            }
          }
          return {
            userId: order.userId,
            amount: payable,
            currency: order.currency,
            gateway: order.gateway,
            referralId: order.referral?.id ?? null,
            referrerId: order.referral?.referrerId ?? null,
            rewardPercent: minted,
          };
        }
        return null;
      }
      case "pending":
        if (outcome.kioskRef) await trx.order.update({ where: { id: order.id }, data: { kioskRef: outcome.kioskRef } });
        return null;
      case "failed":
      case "expired":
        await trx.order.updateMany({
          where: { id: order.id, status: "PENDING" },
          data: { status: outcome.kind === "failed" ? "FAILED" : "EXPIRED" },
        });
        // An abandoned checkout must not burn the family's one welcome discount.
        await trx.referral.deleteMany({ where: { referredOrderId: order.id, status: "PENDING" } });
        return null;
    }
    return null;
  });
  // The receipt is sent after the commit; a mail failure must not undo the payment.
  if (paid) {
    try {
      await notifyOrderPaid(orderId);
    } catch (e) {
      console.error("[notify] order paid failed", orderId, e);
      await logError("payment.receipt", e, { message: "payment settled but the receipt notification failed", meta: { orderId } });
    }
    if (paid.referrerId && paid.referralId && paid.rewardPercent > 0) {
      try {
        await createNotification({
          userId: paid.referrerId,
          kind: "SYSTEM",
          titleAr: "مكافأة الإحالة جاهزة",
          titleEn: "Your referral reward is ready",
          bodyAr: `اشترك صديقك، ولك خصم ${paid.rewardPercent}% على دورة واحدة. يُطبَّق تلقائيًا عند الدفع إذا لم يكن هناك خصم آخر.`,
          bodyEn: `Your friend enrolled, so you get ${paid.rewardPercent}% off one course. It applies automatically at checkout when no other discount is on the order.`,
          href: "/account",
          dedupeKey: `referral-reward:${paid.referralId}`,
        });
      } catch (e) {
        console.error("[notify] referral reward failed", paid.referralId, e);
        await logError("payment.referral", e, { message: "payment settled but the referral reward failed", meta: { orderId, referralId: paid.referralId } });
      }
    }
    await logEvent({ name: "order_paid", userId: paid.userId, props: { ...paid } });
    // A document-delivery failure must never undo a settled payment. The page backfills on first view.
    try {
      await issueDocument(orderId, "INVOICE");
    } catch (e) {
      console.error("[documents] invoice issue failed", orderId, e);
      await logError("payment.invoice", e, { message: "payment settled but the invoice was not issued", meta: { orderId } });
    }
  }
  if (afterRefund) {
    await logWarn("payment.after_refund", "a payment message arrived for an order that is already refunded; nothing was changed", { level: "ERROR", meta: { orderId, eventId } });
  }
  if (closedAccount) {
    await logWarn("payment.closed_account", "a payment arrived for an account that was closed; the course was not opened and the money must be refunded", { level: "ERROR", meta: { orderId } });
  }
  if (replay) return false;
  return true;
}

/**
 * Records a refund that already happened (or was settled outside the site): the order is REFUNDED, the access it gave
 * ends now, and each sale row gets a negative REFUND row with the original rates; the sale rows are never touched.
 * Safe to call twice: a fixed event key makes the second call a no-op. Returns false when nothing changed.
 * The caller refunds the money first (admin: Stripe/Ziina API; stores: Apple/Google already did).
 */
export async function revokeOrder(orderId: string, source: Record<string, unknown>): Promise<boolean> {
  const done = await db.$transaction(async (trx) => {
    const order = await trx.order.findUnique({ where: { id: orderId }, select: { status: true } });
    // A later call finds the order already REFUNDED and changes nothing.
    if (order?.status !== "PAID") return false;
    // A fixed key: a racing second refund fails here (throws) instead of recording (and issuing) two.
    await trx.paymentEvent.create({ data: { orderId, gatewayEventId: `refund:${orderId}`, payload: source as Prisma.InputJsonValue } });
    const sales = await trx.ledgerEntry.findMany({ where: { orderId, kind: "SALE" } });
    await trx.order.update({ where: { id: orderId }, data: { status: "REFUNDED" } });
    await trx.entitlement.updateMany({ where: { orderId }, data: { endsAt: new Date() } });
    if (sales.length) {
      // A refund is a new negative row with the original rates; the sale row is never touched.
      await trx.ledgerEntry.createMany({
        data: sales.map((s) => ({
          kind: "REFUND" as const,
          orderId,
          orderItemId: s.orderItemId,
          instructorId: s.instructorId,
          courseId: s.courseId,
          subjectId: s.subjectId,
          gradeId: s.gradeId,
          currency: s.currency,
          gross: -s.gross,
          vat: -s.vat,
          net: -s.net,
          platformFee: -s.platformFee,
          instructorNet: -s.instructorNet,
          corporateTax: -s.corporateTax,
          corporateTaxBp: s.corporateTaxBp,
          instructorPayout: -s.instructorPayout,
          platformDiscount: -s.platformDiscount,
          vatRateBp: s.vatRateBp,
          platformShareBp: s.platformShareBp,
          reversalOfId: s.id,
        })),
        skipDuplicates: true,
      });
    }
    return true;
  });
  if (!done) return false;
  // The refund is recorded; a document failure must not undo it. The nightly job issues a missing credit note.
  try {
    await issueCreditNote(orderId);
  } catch (e) {
    console.error("[documents] credit note failed", orderId, e);
    await logError("payment.credit_note", e, { message: "a refund is recorded but its credit note was not issued; the nightly job tries again", meta: { orderId } });
  }
  return true;
}