"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { splitByCourse } from "@/lib/books";
import { db } from "@/lib/db";
import { formatMoney, toMinor } from "@/lib/format";
import { createNotification } from "@/lib/notify";
import { requireAdmin } from "@/lib/staff";

/**
 * The owner transferred the money from the bank and records it. Only an acknowledged, positive, unpaid statement of a teacher with
 * bank details can be marked, once. `amount` is what was really sent (it defaults to the statement), and it is booked per course
 * in the payout log, so the Books page shows what is still owed. The teacher gets a notice and an email with the reference.
 */
export async function markPayoutPaid(form: FormData) {
  const me = await requireAdmin();
  const d = z
    .object({ id: z.string().min(1), reference: z.string().trim().min(3).max(100), amount: z.coerce.number().positive().max(1_000_000).optional() })
    .parse(Object.fromEntries(form));
  const s = await db.teacherStatement.findUnique({ where: { id: d.id }, include: { instructor: { select: { payoutIban: true, payoutHolder: true } } } });
  if (!s || s.paidAt || s.status !== "ACKNOWLEDGED" || s.instructorPayout <= 0 || !s.instructor.payoutIban || !s.instructor.payoutHolder) return;
  const sent = d.amount ? toMinor(d.amount, s.currency) : s.instructorPayout;

  // The courses the statement covers, weighted by what each earned in its window.
  const [y, m] = s.period.split("-").map(Number);
  const from = s.coversFrom ?? new Date(Date.UTC(y, m - 1, 1));
  const to = s.coversTo ?? new Date(Date.UTC(y, m, 1));
  const earned = await db.ledgerEntry.groupBy({
    by: ["courseId"],
    where: { instructorId: s.instructorId, currency: s.currency, createdAt: { gte: from, lt: to } },
    _sum: { instructorPayout: true },
  });
  const perCourse = splitByCourse(sent, new Map(earned.map((e) => [e.courseId, e._sum.instructorPayout ?? 0])));
  const paidAt = new Date();

  // The paidAt guard in the filter makes a double click or a second admin harmless; the transfers land in the same transaction.
  const marked = await db.$transaction(async (trx) => {
    const { count } = await trx.teacherStatement.updateMany({ where: { id: d.id, paidAt: null }, data: { paidAt, paidReference: d.reference, paidById: me.id } });
    if (!count) return false;
    if (perCourse.size > 0) {
      await trx.payoutTransfer.createMany({
        data: [...perCourse].map(([courseId, amount]) => ({
          instructorId: s.instructorId,
          courseId,
          currency: s.currency,
          amount,
          reference: d.reference,
          paidAt,
          statementId: s.id,
          createdById: me.id,
        })),
      });
    }
    return true;
  });
  if (!marked) return;
  await createNotification({
    userId: s.instructorId,
    kind: "PAYOUT_PAID",
    titleAr: `تم تحويل كشف ${s.period}`,
    titleEn: `Your ${s.period} statement was paid`,
    bodyAr: `المبلغ: ${formatMoney(sent, s.currency, "ar")}. المرجع: ${d.reference}`,
    bodyEn: `Amount: ${formatMoney(sent, s.currency, "en")}. Reference: ${d.reference}`,
    href: "/teacher/earnings",
    dedupeKey: `payout:${s.id}`,
  });
  revalidatePath("/[locale]/admin/payouts", "page");
  revalidatePath("/[locale]/admin/books", "page");
  revalidatePath("/[locale]/teacher/earnings", "page");
}
