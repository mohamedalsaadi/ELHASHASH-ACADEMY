"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";

/** "Tell me when it opens": keeps the student's wish for a subject of a grade. Pressing twice changes nothing. */
export async function wantSubject(form: FormData) {
  const session = await auth();
  if (session?.user?.role !== "STUDENT") return;
  const gradeId = String(form.get("gradeId") ?? "");
  const subjectId = String(form.get("subjectId") ?? "");
  // Only a subject that grade really teaches.
  if (!(await db.gradeSubject.findUnique({ where: { gradeId_subjectId: { gradeId, subjectId } } }))) return;
  await db.subjectInterest.createMany({ data: [{ userId: session.user.id, gradeId, subjectId }], skipDuplicates: true });
  revalidatePath("/[locale]/courses/c/[country]/[level]/[subject]", "page");
  revalidatePath("/[locale]/courses/[slug]", "page");
}
