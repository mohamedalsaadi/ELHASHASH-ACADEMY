"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { findUserByPhone } from "@/lib/user-phone";
import { CONSENT_VERSION } from "@/lib/live-rules";
import { takeAttempt } from "@/lib/rate-limit";
import { phoneSchema } from "@/lib/schemas/auth";
import { hashToken } from "@/lib/token-utils";

/**
 * A parent links a child with the six-digit code the student generated in their account page.
 * Six digits is 1-in-a-million per guess, so the window matters: ten tries per parent per 15
 * minutes, each taken before anything is looked up. Deleting the code is what uses it, so one code links one parent.
 */
export async function linkChild(_: unknown, form: FormData): Promise<"ok" | "not_found" | "bad_code" | "already"> {
  const session = await auth();
  if (!session?.user) notFound();
  if (session.user.role !== "PARENT") return "not_found";

  if (!(await takeAttempt(`link:${session.user.id}`, 10, 15 * 60_000))) return "not_found";

  const d = z
    .object({ phone: phoneSchema, code: z.string().trim().regex(/^\d{6}$/) })
    .safeParse(Object.fromEntries(form));
  if (!d.success) return "bad_code";

  const student = await findUserByPhone(d.data.phone);
  if (!student || student.role !== "STUDENT") return "not_found";

  const pair = { parentId: session.user.id, studentId: student.id };
  const linked = () => db.parentLink.findUnique({ where: { parentId_studentId: pair } });
  if (await linked()) return "already";

  const done = await db.$transaction(async (trx) => {
    const used = await trx.parentCode.deleteMany({ where: { studentId: student.id, codeHash: hashToken(d.data.code), expiresAt: { gt: new Date() } } });
    if (used.count !== 1) return false;
    await trx.parentLink.create({ data: pair });
    return true;
  });
  // A double press: the first one used the code and made the link.
  if (!done) return (await linked()) ? "already" : "bad_code";
  revalidatePath("/[locale]/parent", "page");
  revalidatePath("/[locale]/account", "page");
  return "ok";
}

/**
 * A linked parent consents, once, to their child joining live lectures. Only a parent account can
 * write this row, so its existence is evidence that a guardian acted. Never overwritten: the first
 * consent stands, with the wording version that was shown at the time.
 */
export async function recordChildConsent(form: FormData) {
  const session = await auth();
  if (!session?.user) notFound();
  if (session.user.role !== "PARENT") notFound();

  const studentId = z.string().min(1).parse(form.get("studentId"));
  const link = await db.parentLink.findUnique({
    where: { parentId_studentId: { parentId: session.user.id, studentId } },
    include: { parent: { select: { name: true } } },
  });
  if (!link) notFound();

  await db.guardianConsent.upsert({
    where: { studentId },
    create: {
      studentId,
      parentId: session.user.id,
      guardianName: link.parent.name,
      rulesVersion: CONSENT_VERSION,
      verifiedAt: new Date(),
    },
    // A linked parent acting in the app is verification; the first name and wording still stand.
    update: { verifiedAt: new Date() },
  });
  revalidatePath("/[locale]/parent", "page");
  revalidatePath("/[locale]/live", "layout");
}
