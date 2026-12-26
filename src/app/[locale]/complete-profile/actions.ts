"use server";

import { Prisma } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { needsGuardian, parseBirthDate, studentAgeError } from "@/lib/age";
import { countryOfGrade, guardianReachable, guardianViaWhatsApp, sendGuardianRequest } from "@/lib/guardian";
import { withCountry } from "@/lib/phone";
import { gradeCoursesUrl, gradeInCountry } from "@/lib/catalog";
import { db } from "@/lib/db";
import { PRIVACY_VERSION } from "@/lib/legal";
import { missingProfile } from "@/lib/profile";
import { safeNext } from "@/lib/safe-redirect";
import { completeProfileSchema } from "@/lib/schemas/auth";
import { logEvent } from "@/lib/site-log";
import { hashToken, newToken } from "@/lib/token-utils";

/**
 * Fills what a first Google sign-in could not collect: grade (and country) and birth date right after sign-in, the phone
 * only when the student arrives from checkout (`askPhone`). Under 13 also needs a guardian. The terms were accepted on
 * the sign-in button, and the time is recorded here.
 */
export async function completeProfile(form: FormData) {
  const locale = form.get("locale") === "en" ? "en" : "ar";
  const next = safeNext(form.get("next"), "");
  const askPhone = form.get("askPhone") === "1";
  // Every way back to the form keeps the page the student was heading to, and whether the phone is asked.
  const back = (error: string) => redirect(`/${locale}/complete-profile?error=${error}${next ? `&next=${encodeURIComponent(next)}` : ""}${askPhone ? "&phone=1" : ""}`);
  const session = await auth();
  if (!session?.user) return redirect(`/${locale}/signin`);
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, phone: true, gradeId: true, dateOfBirth: true, termsAcceptedAt: true, name: true },
  });
  if (!user) return redirect(`/${locale}/signin`);
  if (user.role !== "STUDENT") {
    const home = user.role === "PARENT" ? "parent" : user.role === "ADMIN" ? "admin" : "teacher";
    return redirect(`/${locale}/${home}`);
  }
  const missing = missingProfile(user);
  const need = { grade: missing.grade, dob: missing.dob, phone: missing.phone && askPhone };
  if (!need.grade && !need.dob && !need.phone) return redirect(next || (await gradeCoursesUrl(locale, user.gradeId)));

  const parsed = completeProfileSchema(need).safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue.path[0] ?? "");
    const code =
      issue.message === "guardian_required" || issue.message === "invalid_birthdate"
        ? issue.message
        : field === "phone"
          ? "invalid_phone"
          : field.startsWith("guardian")
            ? "guardian_required"
            : "invalid_grade";
    // A refused form leaves no other trace; without this a student who cannot finish is invisible.
    await logEvent({ level: "WARN", source: "profile.complete", message: "Profile form refused", userId: user.id, meta: { code, field } });
    return back(code);
  }
  const d = parsed.data;
  if (need.grade && !(await gradeInCountry(d.gradeId!, d.countryId!))) {
    return back("invalid_grade");
  }

  const dob = need.dob ? parseBirthDate(d.dateOfBirth)! : null;
  // Under 13 there is no student account (a parent signs up instead); a teen under their country's age brings a guardian.
  const country = await countryOfGrade(need.grade ? d.gradeId : user.gradeId);
  const ageError = dob ? studentAgeError(dob, country, d) : null;
  if (ageError) return back(ageError);
  const minor = needsGuardian(dob, country);
  if (minor && !guardianReachable({ studentPhone: d.phone ?? user.phone, guardianPhone: d.guardianPhone, guardianEmail: d.guardianEmail })) {
    return back("guardian_required");
  }
  const guardianPhone = d.guardianPhone && withCountry(d.guardianPhone, country);
  const token = minor ? newToken() : null;
  const tokenHash = token ? hashToken(token) : null;
  try {
    await db.$transaction(async (trx) => {
      await trx.user.update({
        where: { id: user.id },
        data: {
          ...(need.phone ? { phone: d.phone, phoneVerifiedAt: null } : {}),
          ...(need.grade ? { gradeId: d.gradeId } : {}),
          ...(dob ? { dateOfBirth: dob } : {}),
          ...(user.termsAcceptedAt ? {} : { termsAcceptedAt: new Date(), aiConsentAt: new Date() }),
        },
      });
      if (minor) {
        await trx.guardianConsent.upsert({
          where: { studentId: user.id },
          create: {
            studentId: user.id,
            parentId: null,
            guardianName: d.guardianName!,
            guardianPhone,
            guardianEmail: d.guardianEmail ?? null,
            viaWhatsApp: guardianViaWhatsApp(),
            rulesVersion: PRIVACY_VERSION,
            source: "SIGNUP",
            verifyTokenHash: tokenHash,
            verifyExpiresAt: new Date(Date.now() + 7 * 86_400_000),
          },
          // A retry gets a fresh verification link; the first guardian name and email still stand.
          update: { guardianPhone, viaWhatsApp: guardianViaWhatsApp(), verifyTokenHash: tokenHash, verifyExpiresAt: new Date(Date.now() + 7 * 86_400_000) },
        });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return back("phone_taken");
    }
    throw e;
  }

  if (minor && guardianPhone && token) {
    await sendGuardianRequest({ childName: user.name, guardianPhone, guardianEmail: d.guardianEmail, token, locale });
  }

  revalidatePath("/[locale]/dashboard", "page");
  // On to the page they were heading to; otherwise the course list for their own country and level.
  redirect(next || (await gradeCoursesUrl(locale, d.gradeId ?? user.gradeId)));
}
