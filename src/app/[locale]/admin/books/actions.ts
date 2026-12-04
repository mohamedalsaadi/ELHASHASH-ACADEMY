"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { toMinor } from "@/lib/format";
import { fetchIntent, recordIntentFee } from "@/lib/ziina";
import { requireAdmin } from "@/lib/staff";

const CURRENCIES = ["AED", "SAR", "KWD", "QAR", "BHD", "OMR", "EGP"] as const;
const money = z.coerce.number().refine((n) => Number.isFinite(n) && n !== 0 && Math.abs(n) <= 1_000_000, "amount");
const when = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).transform((s) => new Date(`${s}T12:00:00+04:00`));

const refresh = () => {
  revalidatePath("/[locale]/admin/books", "page");
  revalidatePath("/[locale]/admin/payouts", "page");
};

/** The owner sent money to a teacher for one course. A transfer that covers several courses is one submission per course with the same reference. */
export async function recordTransfer(form: FormData) {
  const me = await requireAdmin();
  const d = z
    .object({
      instructorId: z.string().min(1),
      courseId: z.string().min(1),
      currency: z.enum(CURRENCIES),
      amount: money,
      reference: z.string().trim().min(3).max(100),
      paidAt: when,
      note: z.string().trim().max(300).optional(),
    })
    .parse(Object.fromEntries(form));
  // The course must belong to the teacher being paid: a typo here would put money on someone else's books.
  const course = await db.course.findFirst({ where: { id: d.courseId, instructorId: d.instructorId }, select: { id: true } });
  if (!course) return;
  await db.payoutTransfer.create({
    data: {
      instructorId: d.instructorId,
      courseId: d.courseId,
      currency: d.currency,
      amount: toMinor(d.amount, d.currency),
      reference: d.reference,
      paidAt: d.paidAt,
      note: d.note || null,
      createdById: me.id,
    },
  });
  refresh();
}

/** The gateway paid out to the academy's bank. */
export async function recordCashout(form: FormData) {
  const me = await requireAdmin();
  const d = z
    .object({
      gateway: z.enum(["ZIINA", "STRIPE", "PAYMOB"]),
      amount: money,
      reference: z.string().trim().min(2).max(100),
      receivedAt: when,
      note: z.string().trim().max(300).optional(),
    })
    .parse(Object.fromEntries(form));
  await db.gatewayCashout.create({
    data: { gateway: d.gateway, currency: "AED", amount: toMinor(d.amount, "AED"), reference: d.reference, receivedAt: d.receivedAt, note: d.note || null, createdById: me.id },
  });
  refresh();
}

/** Reads the fee of every paid Ziina order that has none yet, straight from Ziina. Read-only against Ziina. */
export async function syncZiinaFees() {
  await requireAdmin();
  const orders = await db.order.findMany({
    where: { gateway: "ZIINA", status: "PAID", gatewayFee: null, gatewayOrderId: { not: null } },
    select: { id: true, gatewayOrderId: true },
    take: 100,
  });
  for (const o of orders) {
    try {
      await recordIntentFee(o.id, await fetchIntent(o.gatewayOrderId!));
    } catch (e) {
      console.error("[books] fee sync failed", o.id, e);
    }
  }
  refresh();
}
