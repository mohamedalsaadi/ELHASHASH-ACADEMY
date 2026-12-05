"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { isLimited, recordAttempt } from "@/lib/rate-limit";
import { openSiteTicket, ticketMessage } from "@/lib/report";

const DAY_MS = 86_400_000;

/**
 * "Report" on a public course review or a lesson question thread. A review is public, so any signed-in person may report it;
 * a thread is private, so only its asker and the course's staff may.
 */
export async function reportContent(_: unknown, form: FormData): Promise<"ok" | "limited" | "invalid"> {
  const session = await auth();
  if (!session?.user) return "invalid";
  const d = z.object({ kind: z.enum(["review", "question"]), id: z.string().min(1).max(40) }).safeParse(Object.fromEntries(form));
  if (!d.success) return "invalid";

  const key = `report:${session.user.id}`;
  if (await isLimited(key, 10, DAY_MS)) return "limited";

  let message: string;
  if (d.data.kind === "review") {
    const r = await db.courseReview.findFirst({
      where: { id: d.data.id, status: "PUBLISHED" },
      select: { id: true, stars: true, text: true, course: { select: { titleEn: true } } },
    });
    if (!r) return "invalid";
    message = ticketMessage([`Reported: course review ${r.id} (${r.stars}/5)`, `Course: ${r.course.titleEn}`, `Reported by user ${session.user.id}`, "Remove it in /admin/reviews if it breaks the rules."], r.text);
  } else {
    const q = await db.question.findUnique({
      where: { id: d.data.id },
      select: { id: true, userId: true, body: true, answer: true, lesson: { select: { titleEn: true, unit: { select: { course: { select: { titleEn: true, instructorId: true } } } } } } },
    });
    const course = q?.lesson.unit.course;
    const allowed = !!q && (q.userId === session.user.id || course?.instructorId === session.user.id || session.user.role === "ADMIN");
    if (!q || !allowed) return "invalid";
    const by = q.userId === session.user.id ? "the student who asked (about the answer)" : "course staff (about the question)";
    message = ticketMessage(
      [`Reported: lesson question ${q.id}`, `Course: ${course!.titleEn} · ${q.lesson.titleEn}`, `Reported by ${by}, user ${session.user.id}`],
      `Question: ${q.body}${q.answer ? `\n\nAnswer: ${q.answer}` : ""}`,
    );
  }

  await recordAttempt(key);
  await openSiteTicket(session.user.id, "report", message);
  return "ok";
}
