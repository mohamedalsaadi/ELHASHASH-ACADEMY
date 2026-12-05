// The owner's books: what each teacher is owed per course, what was sent, and what the payment gateway kept and still holds.
// Everything is derived from three append-only sources (LedgerEntry, PayoutTransfer, GatewayCashout) plus Order.gatewayFee,
// so nothing here is a stored balance that can drift.
import { db } from "./db";
import { allocate } from "./documents";
import type { Currency } from "./pricing-engine";

export type CourseBook = {
  instructorId: string;
  courseId: string;
  currency: Currency;
  sales: number;
  refunds: number;
  /// Buyer-paid money, after refunds.
  gross: number;
  /// Teacher's earned payout, after refunds (sum of LedgerEntry.instructorPayout).
  earned: number;
  platformFee: number;
  /// Sent to the teacher for this course (sum of PayoutTransfer.amount).
  paid: number;
  /// earned - paid. Negative means the teacher was paid ahead of earning.
  owed: number;
};

type LedgerGroup = { instructorId: string; courseId: string; currency: Currency; sales: number; refunds: number; gross: number; platformFee: number; earned: number };
type TransferGroup = { instructorId: string; courseId: string; currency: Currency; amount: number };

/** Pure: joins the ledger totals and the transfer totals per teacher, course and currency. */
export function combineBooks(ledger: LedgerGroup[], transfers: TransferGroup[]): CourseBook[] {
  const map = new Map<string, CourseBook>();
  const get = (g: { instructorId: string; courseId: string; currency: Currency }) => {
    const key = `${g.instructorId}|${g.courseId}|${g.currency}`;
    let b = map.get(key);
    if (!b) map.set(key, (b = { instructorId: g.instructorId, courseId: g.courseId, currency: g.currency, sales: 0, refunds: 0, gross: 0, earned: 0, platformFee: 0, paid: 0, owed: 0 }));
    return b;
  };
  for (const g of ledger) {
    const b = get(g);
    b.sales += g.sales;
    b.refunds += g.refunds;
    b.gross += g.gross;
    b.platformFee += g.platformFee;
    b.earned += g.earned;
  }
  for (const t of transfers) get(t).paid += t.amount;
  for (const b of map.values()) b.owed = b.earned - b.paid;
  return [...map.values()];
}

/**
 * Splits a transfer over courses in proportion to what each earned in the window it settles, so a transfer for a statement
 * lands on the right courses. Falls back to the largest earner when nothing positive was earned (the whole amount is one row).
 */
export function splitByCourse(amount: number, earnedByCourse: Map<string, number>): Map<string, number> {
  const entries = [...earnedByCourse].filter(([, v]) => v > 0);
  if (entries.length === 0) {
    const first = [...earnedByCourse.keys()][0];
    return first ? new Map([[first, amount]]) : new Map();
  }
  const parts = allocate(amount, entries.map(([, v]) => v));
  return new Map(entries.map(([id], i) => [id, parts[i]]));
}

export type GatewayBook = {
  gateway: "ZIINA" | "STRIPE" | "PAYMOB" | "MANUAL" | "APPLE" | "GOOGLE";
  /// Buyer-paid money that came through this gateway, after refunds.
  collected: number;
  /// Fees the gateway kept, where known.
  fees: number;
  feesKnown: number;
  /// Paid orders whose fee is not known yet.
  feesMissing: number;
  /// Paid out to the academy's bank.
  cashedOut: number;
  /// collected - fees - cashedOut: what the gateway still owes the academy.
  holding: number;
};

export function gatewayBook(g: Omit<GatewayBook, "holding">): GatewayBook {
  return { ...g, holding: g.collected - g.fees - g.cashedOut };
}

export async function loadCourseBooks() {
  const [ledger, transfers] = await Promise.all([
    db.ledgerEntry.groupBy({
      by: ["instructorId", "courseId", "currency", "kind"],
      where: { instructorId: { not: null } },
      _sum: { gross: true, platformFee: true, instructorPayout: true },
      _count: { _all: true },
    }),
    db.payoutTransfer.groupBy({ by: ["instructorId", "courseId", "currency"], _sum: { amount: true } }),
  ]);
  const books = combineBooks(
    ledger.map((r) => ({
      instructorId: r.instructorId!,
      courseId: r.courseId,
      currency: r.currency,
      sales: r.kind === "SALE" ? r._count._all : 0,
      refunds: r.kind === "REFUND" ? r._count._all : 0,
      gross: r._sum.gross ?? 0,
      platformFee: r._sum.platformFee ?? 0,
      earned: r._sum.instructorPayout ?? 0,
    })),
    transfers.map((r) => ({ instructorId: r.instructorId, courseId: r.courseId, currency: r.currency, amount: r._sum.amount ?? 0 })),
  );
  const [users, courses] = await Promise.all([
    db.user.findMany({ where: { id: { in: [...new Set(books.map((b) => b.instructorId))] } }, select: { id: true, name: true } }),
    db.course.findMany({ where: { id: { in: [...new Set(books.map((b) => b.courseId))] } }, select: { id: true, titleAr: true, titleEn: true } }),
  ]);
  const uName = new Map(users.map((u) => [u.id, u.name]));
  const cById = new Map(courses.map((c) => [c.id, c]));
  return books
    .map((b) => ({ ...b, teacher: uName.get(b.instructorId) ?? "?", titleAr: cById.get(b.courseId)?.titleAr ?? b.courseId, titleEn: cById.get(b.courseId)?.titleEn ?? b.courseId }))
    .sort((a, b) => a.teacher.localeCompare(b.teacher) || b.owed - a.owed);
}

/** The store's cut on an in-app purchase is already off the ledger (proceeds only), so the books never charge it again. */
const NOT_STORE_FEE = { OR: [{ gatewayFeeSource: null }, { gatewayFeeSource: { not: "STORE" } }] };

/** One row per gateway that has any money through it, AED only (every gateway sale is charged in AED). */
export async function loadGatewayBooks(): Promise<GatewayBook[]> {
  const gateways = ["ZIINA", "STRIPE", "PAYMOB", "MANUAL", "APPLE", "GOOGLE"] as const;
  const rows = await Promise.all(
    gateways.map(async (gateway) => {
      // Apple and Google pay out proceeds with their cut already taken, and the ledger records only those proceeds,
      // so their cut is no fee to charge here and nothing waits for one.
      const store = gateway === "APPLE" || gateway === "GOOGLE";
      const [collected, fee, missing, cash] = await Promise.all([
        db.ledgerEntry.aggregate({ where: { currency: "AED", order: { gateway } }, _sum: { gross: true } }),
        db.order.aggregate({ where: { gateway, currency: "AED", status: "PAID", gatewayFee: { not: null }, ...NOT_STORE_FEE }, _sum: { gatewayFee: true }, _count: { _all: true } }),
        // A MANUAL order took no gateway money, so it has no fee to wait for.
        gateway === "MANUAL" || store ? Promise.resolve(0) : db.order.count({ where: { gateway, currency: "AED", status: "PAID", gatewayFee: null, total: { gt: 0 } } }),
        db.gatewayCashout.aggregate({ where: { gateway, currency: "AED" }, _sum: { amount: true } }),
      ]);
      return gatewayBook({
        gateway,
        collected: collected._sum.gross ?? 0,
        fees: fee._sum.gatewayFee ?? 0,
        feesKnown: fee._count._all,
        feesMissing: missing,
        cashedOut: cash._sum.amount ?? 0,
      });
    }),
  );
  return rows.filter((r) => r.collected !== 0 || r.cashedOut !== 0 || r.fees !== 0);
}

/** The academy's own share and what is left of it once the gateway fees are paid. */
export async function loadPlatformBook() {
  const [fee, fees] = await Promise.all([
    db.ledgerEntry.aggregate({ where: { currency: "AED" }, _sum: { platformFee: true } }),
    db.order.aggregate({ where: { currency: "AED", status: "PAID", gatewayFee: { not: null }, ...NOT_STORE_FEE }, _sum: { gatewayFee: true } }),
  ]);
  const platformFee = fee._sum.platformFee ?? 0;
  const gatewayFees = fees._sum.gatewayFee ?? 0;
  return { platformFee, gatewayFees, kept: platformFee - gatewayFees };
}

export async function loadRecentTransfers(take = 30) {
  const rows = await db.payoutTransfer.findMany({ orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }], take, include: { instructor: { select: { name: true } } } });
  const courses = await db.course.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.courseId))] } }, select: { id: true, titleAr: true, titleEn: true } });
  const cById = new Map(courses.map((c) => [c.id, c]));
  return rows.map((r) => ({ ...r, titleAr: cById.get(r.courseId)?.titleAr ?? r.courseId, titleEn: cById.get(r.courseId)?.titleEn ?? r.courseId }));
}
