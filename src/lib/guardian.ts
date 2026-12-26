import { db } from "@/lib/db";
import { appUrl, emailLayout, sendMail } from "@/lib/mail";
import { logWarn } from "@/lib/log-error";
import { samePhone } from "@/lib/phone";
import { takeAttempt } from "@/lib/rate-limit";
import { hashToken, newToken } from "@/lib/token-utils";
import { sendWhatsAppGuardianLink, whatsappEnabled } from "@/lib/whatsapp";

/** The country code of a grade, which decides a student's guardian age (`needsGuardian` in lib/age). */
export async function countryOfGrade(gradeId: string | null | undefined): Promise<string | null> {
  if (!gradeId) return null;
  return (await db.grade.findUnique({ where: { id: gradeId }, select: { country: { select: { code: true } } } }))?.country.code ?? null;
}

/** True when the consent link will go only to the guardian's WhatsApp, so opening it proves they hold that number. */
export const guardianViaWhatsApp = () => whatsappEnabled();

/**
 * The guardian must be someone else, and the link must have a way to reach them. Every form that takes a guardian asks here.
 */
export function guardianReachable(a: { studentPhone: string | null | undefined; guardianPhone?: string; guardianEmail?: string }): boolean {
  if (!a.guardianPhone || (a.studentPhone && samePhone(a.guardianPhone, a.studentPhone))) return false;
  return guardianViaWhatsApp() || !!a.guardianEmail;
}

/**
 * Sends the consent link. With WhatsApp on it goes only to the guardian's number (an email would let the child
 * approve for themselves); with WhatsApp off the optional email is the fallback. Returns whether it was accepted for
 * sending; when it was not, the owner is told, and the student can send it again (resendGuardianRequest).
 */
export async function sendGuardianRequest(a: GuardianRequest): Promise<boolean> {
  const sent = await deliver(a).catch(() => false);
  if (!sent) await logWarn("guardian.send", "a guardian's consent link could not be sent", { level: "ERROR", meta: { via: guardianViaWhatsApp() ? "whatsapp" : "email" } });
  return sent;
}

type GuardianRequest = {
  childName: string;
  guardianPhone: string;
  guardianEmail?: string | null;
  token: string;
  locale: "ar" | "en";
};

async function deliver(a: GuardianRequest): Promise<boolean> {
  if (guardianViaWhatsApp()) return sendWhatsAppGuardianLink(a.guardianPhone, a.childName, a.token, a.locale);
  if (!a.guardianEmail) return false;
  const ar = a.locale === "ar";
  return sendMail({
    to: a.guardianEmail,
    subject: ar ? "تأكيد موافقة ولي الأمر" : "Confirm your consent for a Dhirwa account",
    html: emailLayout(
      ar ? "تأكيد موافقة ولي الأمر" : "Confirm your consent",
      [ar ? `أنشأ ${a.childName} حسابًا على ذروة بموافقتك. اضغط الرابط لتأكيد موافقتك على استخدام المنصة.` : `${a.childName} created a Dhirwa account with your consent. Open the link to confirm that you agree to them using the platform.`],
      { href: `${appUrl()}/${a.locale}/guardian/confirm?token=${a.token}`, label: ar ? "تأكيد الموافقة" : "Confirm consent" },
      ar ? "ar" : "en",
    ),
  });
}

/**
 * Sends a student's open consent request again, to the guardian they named at sign-up, three times a day at most. The new
 * link replaces the earlier one only once it is on its way, so a failure leaves the earlier one working.
 */
export async function resendGuardianRequest(studentId: string): Promise<"sent" | "failed" | "limited" | "done"> {
  const row = await db.guardianConsent.findUnique({ where: { studentId }, include: { student: { select: { name: true, locale: true } } } });
  if (!row || row.verifiedAt) return "done";
  if (!(await takeAttempt(`guardian-link:${studentId}`, 3, 86_400_000))) return "limited";
  const token = newToken();
  const viaWhatsApp = guardianViaWhatsApp();
  if (viaWhatsApp && !row.guardianPhone) return "failed";
  const locale = row.student.locale === "en" ? "en" : "ar";
  if (!(await sendGuardianRequest({ childName: row.student.name, guardianPhone: row.guardianPhone ?? "", guardianEmail: row.guardianEmail, token, locale }))) return "failed";
  await db.guardianConsent.updateMany({
    where: { studentId, verifiedAt: null },
    data: { verifyTokenHash: hashToken(token), verifyExpiresAt: new Date(Date.now() + 7 * 86_400_000), viaWhatsApp },
  });
  return "sent";
}
