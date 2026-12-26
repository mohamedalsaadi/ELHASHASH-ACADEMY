"use server";

import bcrypt from "bcryptjs";
import { BCRYPT_COST, PASSWORD_MAX, PASSWORD_MIN } from "@/lib/schemas/auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { auth, signOut } from "@/auth";
import { Prisma } from "@/generated/prisma/client";
import { requestReset } from "@/app/[locale]/forgot/actions";
import { maskContacts } from "@/lib/contact-guard";
import { clientIp } from "@/lib/client-ip";
import { db } from "@/lib/db";
import { eraseAccount, PaymentOpenError } from "@/lib/erasure";
import { resendGuardianRequest } from "@/lib/guardian";
import { checkOtp, issueOtp } from "@/lib/otp";
import { isLimited, recordAttempt } from "@/lib/rate-limit";
import { openSiteTicket, ticketMessage } from "@/lib/report";
import { appUrl, emailLayout, sendMail } from "@/lib/mail";
import { newCode, hashToken } from "@/lib/token-utils";
import { issueToken, VERIFY_TTL } from "@/lib/tokens";
import { sendWhatsAppCode, whatsappEnabled } from "@/lib/whatsapp";

async function me() {
  const session = await auth();
  if (!session?.user) notFound();
  return session.user;
}

const codeRoles = (role: string) => role === "STUDENT" || role === "PARENT";

/**
 * Re-authentication for a sensitive change: the current password, or a fresh WhatsApp code to the account's own number.
 * Accounts made by phone or Google never chose a password (the stored hash is random), so the code is their only proof.
 * Staff stay on passwords, as at sign-in.
 */
async function proves(user: { role: string }, row: { passwordHash: string; phone: string | null }, password: string, code: string) {
  if (!code) return bcrypt.compare(password, row.passwordHash);
  return codeRoles(user.role) && !!row.phone && checkOtp(row.phone, code);
}

/** Sends the account's own number a code that can stand in for the password in the two forms below. */
export async function sendAccountCode(): Promise<{ ok: true; phone: string } | { ok: false; error: "too_many" | "send_failed" }> {
  const user = await me();
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { phone: true, locale: true } });
  const phone = row.phone;
  if (!codeRoles(user.role) || !phone?.startsWith("+") || !whatsappEnabled()) return { ok: false, error: "send_failed" };
  // Same keys and limits as the sign-in code request, so the two routes share one budget per number and per host.
  const ip = `otp-ip:${clientIp(await headers())}`;
  const key = `otp-send:${phone}`;
  if ((await isLimited(key, 3, 15 * 60_000)) || (await isLimited(ip, 10, 60 * 60_000))) return { ok: false, error: "too_many" };
  await recordAttempt(key);
  await recordAttempt(ip);
  const code = await issueOtp(phone);
  if (!(await sendWhatsAppCode(phone, code, row.locale === "en" ? "en" : "ar"))) return { ok: false, error: "send_failed" };
  return { ok: true, phone: `${phone.slice(0, 4)}...${phone.slice(-3)}` };
}

async function sendVerify(userId: string, email: string, locale: string) {
  const token = await issueToken(userId, "VERIFY", VERIFY_TTL);
  const ar = locale === "ar";
  const link = `${appUrl()}/${ar ? "ar" : "en"}/verify/${token}`;
  await sendMail({
    to: email,
    subject: ar ? "أكّد بريدك الإلكتروني" : "Confirm your email",
    html: emailLayout(
      ar ? "أكّد بريدك الإلكتروني" : "Confirm your email address",
      [ar ? "اضغط الزر لتأكيد بريدك حتى تصلك الإيصالات والتنبيهات." : "Press the button to confirm your address so receipts and reminders reach you."],
      { href: link, label: ar ? "تأكيد البريد" : "Confirm email" },
      ar ? "ar" : "en",
    ),
  });
}

export async function updateProfile(_: unknown, form: FormData): Promise<"ok" | "invalid_name" | "invalid_email" | "email_taken"> {
  const user = await me();
  // The phone is the account, so the address may be left empty (it is only for receipts and password reset).
  const d = z.object({ name: z.string().trim().min(2).max(80), email: z.union([z.literal(""), z.email().trim().toLowerCase()]) }).safeParse(Object.fromEntries(form));
  if (!d.success) return d.error.issues[0].path[0] === "email" ? "invalid_email" : "invalid_name";

  const name = maskContacts(d.data.name).text;
  if (name.trim().length < 2) return "invalid_name";

  const current = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true, locale: true } });
  const email = d.data.email || null;
  const changed = current.email !== email;
  try {
    await db.$transaction(async (trx) => {
      await trx.user.update({ where: { id: user.id }, data: { name, email, ...(changed ? { emailVerifiedAt: null } : {}) } });
      // Links already sent went to the old address: they say nothing about the new one.
      if (changed) await trx.token.deleteMany({ where: { userId: user.id, kind: { in: ["VERIFY", "RESET"] } } });
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "email_taken";
    throw e;
  }
  if (changed && email) await sendVerify(user.id, email, current.locale);
  revalidatePath("/[locale]/account", "page");
  return "ok";
}

/**
 * For an account that never chose a password (Google, Microsoft, phone): mails a link to its own address to set one, with
 * the same limits and mail as "forgot password". The inbox is the proof, so no current password is asked.
 */
export async function sendPasswordLink(): Promise<"ok"> {
  const user = await me();
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true } });
  if (!row.email) return "ok";
  const form = new FormData();
  form.set("email", row.email);
  return requestReset(null, form);
}

export async function changeOwnPassword(_: unknown, form: FormData): Promise<"ok" | "wrong" | "short"> {
  const user = await me();
  // A stolen session must not brute-force the current password at full speed.
  if (await isLimited(`chpw:${user.id}`, 5, 15 * 60_000)) return "wrong";
  const current = String(form.get("current") ?? "");
  const code = String(form.get("code") ?? "").trim();
  const next = String(form.get("next") ?? "");
  if (next.length < PASSWORD_MIN || next.length > PASSWORD_MAX) return "short";
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await proves(user, row, current, code))) {
    await recordAttempt(`chpw:${user.id}`);
    return "wrong";
  }
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, BCRYPT_COST), passwordChangedAt: new Date() } });
  return "ok";
}

/** Turns optional email (reminders, answers, progress notes) off or on. Receipts and system mail are never affected. */
export async function setEmailOptOut(form: FormData) {
  const user = await me();
  await db.user.update({ where: { id: user.id }, data: { emailOptOutAt: form.get("off") === "1" ? new Date() : null } });
  revalidatePath("/[locale]/account", "page");
}

/** Turns the AI features on (the user has read that their text goes to Google Gemini) or off. */
export async function setAiConsent(form: FormData) {
  const user = await me();
  await db.user.update({ where: { id: user.id }, data: { aiConsentAt: form.get("on") === "1" ? new Date() : null } });
  revalidatePath("/", "layout");
}

export async function sendVerification() {
  const user = await me();
  // Three per hour, so the button cannot be used to flood an inbox or burn the mail quota.
  if (await isLimited(`verify:${user.id}`, 3, 3_600_000)) return;
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true, emailVerifiedAt: true, locale: true } });
  if (row.email && !row.emailVerifiedAt) await sendVerify(user.id, row.email, row.locale);
}

/** Sends the student's guardian a new consent link, to the address or number given at sign-up. */
export async function resendGuardianLink() {
  const user = await me();
  if (user.role !== "STUDENT") return "done" as const;
  return resendGuardianRequest(user.id);
}

/** The raw six-digit code is returned once, to show on screen; only its hash is stored. */
export async function generateParentCode(): Promise<string | null> {
  const user = await me();
  if (user.role !== "STUDENT") return null;
  const code = newCode();
  const expiresAt = new Date(Date.now() + 15 * 60_000);
  // A six-digit code hashes to a million candidates; do not keep expired rows around to be reversed.
  await db.parentCode.deleteMany({ where: { studentId: user.id, expiresAt: { lt: new Date() } } });
  await db.parentCode.upsert({
    where: { studentId: user.id },
    create: { studentId: user.id, codeHash: hashToken(code), expiresAt },
    update: { codeHash: hashToken(code), expiresAt },
  });
  return code;
}

export async function unlinkParent(form: FormData) {
  const user = await me();
  const { id } = z.object({ id: z.string() }).parse(Object.fromEntries(form));
  await db.parentLink.deleteMany({ where: { id, OR: [{ parentId: user.id }, { studentId: user.id }] } });
  revalidatePath("/[locale]/account", "page");
  revalidatePath("/[locale]/parent", "page");
}

/** A student's grade, and with it their country. What they bought is untouched. */
export async function updateGrade(form: FormData) {
  const user = await me();
  if (user.role !== "STUDENT") notFound();
  const gradeId = String(form.get("gradeId") ?? "");
  const grade = await db.grade.findFirst({ where: { id: gradeId, active: true, country: { active: true } }, select: { id: true } });
  if (!grade) return;
  await db.user.update({ where: { id: user.id }, data: { gradeId: grade.id } });
  revalidatePath("/[locale]/account", "page");
  revalidatePath("/[locale]/me", "page");
}

/**
 * Erases the signed-in account. Staff are refused: courses, assignments, exam papers and bank items
 * point at them with ON DELETE RESTRICT and are licensed under a separate agreement, so their
 * removal goes through support.
 */
export async function deleteAccount(_: unknown, form: FormData): Promise<"ok" | "wrong" | "limited" | "denied" | "payment_open"> {
  const user = await me();
  if (user.role !== "STUDENT" && user.role !== "PARENT") return "denied";

  const key = `delete:${user.id}`;
  if (await isLimited(key, 5, 15 * 60_000)) return "limited";

  const password = String(form.get("password") ?? "");
  const code = String(form.get("code") ?? "").trim();
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true, phone: true } });
  if (!(await proves(user, row, password, code))) {
    await recordAttempt(key);
    return "wrong";
  }

  try {
    await eraseAccount(user.id);
  } catch (e) {
    if (e instanceof PaymentOpenError) return "payment_open";
    throw e;
  }
  // The session is now invalid, but sign out so the browser stops presenting it.
  await signOut({ redirectTo: `/${await getLocale()}` });
  return "ok";
}

/**
 * A teacher cannot erase their own account: their courses, students' grants and money owed must be settled first.
 * They ask instead, and an admin handles it from the support inbox. Once a day is enough.
 */
export async function requestAccountDeletion(): Promise<"ok" | "limited" | "denied"> {
  const user = await me();
  if (user.role !== "INSTRUCTOR") return "denied";
  const key = `delete-request:${user.id}`;
  if (await isLimited(key, 1, 86_400_000)) return "limited";
  await recordAttempt(key);
  const courses = await db.course.count({ where: { instructorId: user.id } });
  await openSiteTicket(
    user.id,
    "deletion",
    ticketMessage([`Teacher asks to delete their account: user ${user.id}`, `Courses they teach: ${courses}`, "Settle payouts and move or close the courses, then erase the account."]),
  );
  return "ok";
}
