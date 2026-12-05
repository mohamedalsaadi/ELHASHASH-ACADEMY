"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { maskContacts } from "@/lib/contact-guard";
import { db } from "@/lib/db";
import { notifyAnswer } from "@/lib/notify";
import { assertCourse, requireStaff } from "@/lib/staff";

/**
 * Blocks (or lets back) the student who asked this question from asking the course's teacher anything more.
 * The block belongs to the course's teacher, also when an admin sets it.
 */
export async function setQuestionBlock(form: FormData) {
  const me = await requireStaff();
  const d = z.object({ id: z.string(), on: z.enum(["0", "1"]) }).parse(Object.fromEntries(form));
  const q = await db.question.findUniqueOrThrow({
    where: { id: d.id },
    select: { userId: true, lesson: { select: { unit: { select: { courseId: true, course: { select: { instructorId: true } } } } } } },
  });
  await assertCourse(me, q.lesson.unit.courseId);
  const key = { teacherId: q.lesson.unit.course.instructorId, studentId: q.userId };
  if (d.on === "1") await db.questionBlock.upsert({ where: { teacherId_studentId: key }, create: key, update: {} });
  else await db.questionBlock.deleteMany({ where: key });
  revalidatePath("/[locale]/teacher/questions", "page");
}

/** A teacher answers (or corrects their answer to) a question on one of their own courses. */
export async function answerQuestion(form: FormData) {
  const me = await requireStaff();
  const d = z.object({ id: z.string(), answer: z.string().trim().min(1).max(4000) }).parse(Object.fromEntries(form));
  const q = await db.question.findUniqueOrThrow({ where: { id: d.id }, select: { lesson: { select: { unit: { select: { courseId: true } } } } } });
  await assertCourse(me, q.lesson.unit.courseId);
  await db.question.update({ where: { id: d.id }, data: { answer: maskContacts(d.answer).text, answeredById: me.id, answeredAt: new Date() } });
  await notifyAnswer(d.id);
  revalidatePath("/[locale]/teacher/questions", "page");
  revalidatePath("/[locale]/courses/[slug]/lessons/[lessonId]", "page");
  revalidatePath("/[locale]/dashboard", "page");
}
