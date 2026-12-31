"use server";

import { Prisma } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth, refreshSession } from "@/auth";
import { needsGuardian, parseBirthDate, studentAgeError } from "@/lib/age";
import { logEvent as logBehaviour } from "@/lib/analytics";
import { gradeInCountry } from "@/lib/catalog";
import { maskContacts } from "@/lib/contact-guard";
import { countryOfGrade, guardianReachable, guardianViaWhatsApp, sendGuardianRequest } from "@/lib/guardian";
import { withCountry } from "@/lib/phone";
import { db } from "@/lib/db";
import { PRIVACY_VERSION } from "@/lib/legal";
import { homeAfterProfile, profileAsk } from "@/lib/profile";
import { takeAttempt } from "@/lib/rate-limit";
import { safeNext } from "@/lib/safe-redirect";
import { completeProfileSchema } from "@/lib/schemas/auth";
import { logEvent } from "@/lib/site-log";
import { hashToken, newToken } from "@/lib/token-utils";
import { sendWelcome } from "@/lib/welcome-email";

export type ProfileError =
  | "invalid_name"
  | "invalid_email"
  | "invalid_phone"
  | "invalid_grade"
  | "invalid_birthdate"
  | "child_age"
  | "guardian_required"
  | "terms_required"
  | "phone_taken"
  | "too_many_tries"
  | "email_unusable";

export type ProfileState = {
  error: ProfileError;
  values: { name: string; phone: string; email: string; gradeId: string; guardianName: string; guardianPhone: string; guardianEmail: string; guardianConsent: boolean; acceptTerms: boolean };
} | null;

const ERROR_OF: Record<string, ProfileError> = {
  name: "invalid_name",
  email: "invalid_email",
  phone: "invalid_phone",
  dateOfBirth: "invalid_birthdate",
  acceptTerms: "terms_required",
};

/**
 * Fills what an account still lacks. A new account (`profilePending`) gives everything here and nothing else opens until it
 * has; an older one gives its grade and birth date after a Google sign-in, and its phone when it arrives from checkout.
 */
export async function completeProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const locale = form.get("locale") === "en" ? "en" : "ar";
  const next = safeNext(form.get("next"), "");
  const session = await auth();
  if (!session?.user) return redirect(`/${locale}/signin`);
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, phone: true, email: true, gradeId: true, dateOfBirth: true, termsAcceptedAt: true, name: true, profilePending: true },
  });
  if (!user) return redirect(`/${locale}/signin`);
  const ask = profileAsk(user, form.get("askPhone") === "1");
  if (!ask) return resumeSession(form);

  const parent = ask.type && form.get("type") === "PARENT";
  // A parent has no grade and no birth date.
  const need = parent ? { ...ask, grade: false, dob: false } : ask;
  const text = (name: string) => String(form.get(name) ?? "");
  const values = {
    name: text("name"),
    phone: text("phone"),
    email: text("email"),
    gradeId: text("gradeId"),
    guardianName: text("guardianName"),
    guardianPhone: text("guardianPhone"),
    guardianEmail: text("guardianEmail"),
    guardianConsent: form.get("guardianConsent") === "on",
    acceptTerms: form.get("acceptTerms") === "on",
  };
  // A refused form leaves no other trace; without this a student who cannot finish is invisible.
  const refuse = async (error: ProfileError, field = ""): Promise<ProfileState> => {
    await logEvent({ level: "WARN", source: "profile.complete", message: "Profile form refused", userId: user.id, meta: { code: error, field } });
    return { error, values };
  };

  const parsed = completeProfileSchema(need).safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0].path[0] ?? "");
    return refuse(ERROR_OF[field] ?? (field.startsWith("guardian") ? "guardian_required" : "invalid_grade"), field);
  }
  const d = parsed.data;
  const name = need.name ? maskContacts(d.name!).text : user.name;
  if (need.name && name.trim().length < 2) return refuse("invalid_name");
  if (need.grade && !(await gradeInCountry(d.gradeId!, d.countryId!))) return refuse("invalid_grade");

  const dob = need.dob ? parseBirthDate(d.dateOfBirth)! : null;
  // Under 13 there is no student account (a parent signs up instead); a teen under their country's age brings a guardian.
  const country = parent ? null : await countryOfGrade(need.grade ? d.gradeId : user.gradeId);
  const ageError = dob ? studentAgeError(dob, country, d) : null;
  if (ageError) return refuse(ageError);
  const minor = !parent && needsGuardian(dob, country);
  if (minor && !guardianReachable({ studentPhone: d.phone ?? user.phone, guardianPhone: d.guardianPhone, guardianEmail: d.guardianEmail })) return refuse("guardian_required");
  // While the approval link goes by email, it must not go to the student's own address.
  const ownEmail = (d.email ?? user.email)?.toLowerCase();
  if (minor && !guardianViaWhatsApp() && ownEmail && d.guardianEmail?.toLowerCase() === ownEmail) return refuse("guardian_required", "guardianEmail");
  // The answer below says whether a number or an address is in use, so one account cannot ask about many.
  if ((d.phone || d.email) && !(await takeAttempt(`profile:${user.id}`, 20, 60 * 60_000))) return refuse("too_many_tries");
  const guardianPhone = d.guardianPhone && withCountry(d.guardianPhone, country);
  const token = minor ? newToken() : null;
  const tokenHash = token ? hashToken(token) : null;
  const now = new Date();
  try {
    await db.$transaction(async (trx) => {
      await trx.user.update({
        where: { id: user.id },
        data: {
          ...(need.name ? { name } : {}),
          ...(need.phone ? { phone: d.phone, phoneVerifiedAt: null } : {}),
          ...(d.email ? { email: d.email, emailVerifiedAt: null } : {}),
          ...(need.grade ? { gradeId: d.gradeId } : {}),
          ...(dob ? { dateOfBirth: dob } : {}),
          ...(parent ? { role: "PARENT" as const, gradeId: null, dateOfBirth: null } : {}),
          // The tick on this form names the AI service too, so it turns AI on.
          ...(need.terms || !user.termsAcceptedAt ? { termsAcceptedAt: now, aiConsentAt: now } : {}),
          profilePending: false,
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
      // The number and the address are both unique. Look at which one is held, so the person fixes the right box.
      const phoneHeld = need.phone && d.phone && (await db.user.count({ where: { phone: d.phone, id: { not: user.id } } })) > 0;
      return refuse(phoneHeld ? "phone_taken" : "email_unusable");
    }
    throw e;
  }

  if (user.profilePending) await logBehaviour({ name: "profile_completed", userId: user.id, props: { role: parent ? "PARENT" : "STUDENT" } });
  if (d.email) await sendWelcome(user.id, d.email, locale);
  if (minor && guardianPhone && token) {
    await sendGuardianRequest({ childName: name, guardianPhone, guardianEmail: d.guardianEmail, token, locale });
  }

  revalidatePath("/[locale]/dashboard", "page");
  // The session carries the role and the "details missing" mark; both have just changed.
  await refreshSession({});
  redirect(await homeAfterProfile(locale, { role: parent ? "PARENT" : user.role, gradeId: d.gradeId ?? user.gradeId }, next));
}

/** The details are in the database already but this browser's session is older: renew it and go on (see Resume.tsx). */
export async function resumeSession(form: FormData): Promise<never> {
  const locale = form.get("locale") === "en" ? "en" : "ar";
  const session = await auth();
  if (!session?.user) return redirect(`/${locale}/signin`);
  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true, gradeId: true } });
  if (!user) return redirect(`/${locale}/signin`);
  await refreshSession({});
  return redirect(await homeAfterProfile(locale, user, safeNext(form.get("next"), "")));
}
