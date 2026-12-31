"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { signIn } from "@/auth";
import { currentSrc, logEvent } from "@/lib/analytics";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/client-ip";
import { Prisma } from "@/generated/prisma/client";
import { appUrl, emailLayout, sendMail } from "@/lib/mail";
import { completeProfileUrl } from "@/lib/profile";
import { takeAttempt } from "@/lib/rate-limit";
import { safeNext } from "@/lib/safe-redirect";
import { BCRYPT_COST, signUpSchema } from "@/lib/schemas/auth";
import { verifyTurnstile } from "@/lib/turnstile";
import { sendWelcome } from "@/lib/welcome-email";

export type SignUpState = {
  error?: "invalid_email" | "invalid_phone" | "password_too_short" | "check_email" | "check_phone" | "too_many";
  values?: { by: "phone" | "email"; phone: string; email: string };
} | null;

/** Step one of a sign-up: makes the account and signs the person in. /complete-profile asks for everything else. */
export async function signUp(_: SignUpState, form: FormData): Promise<SignUpState> {
  const values = {
    by: form.get("by") === "email" ? ("email" as const) : ("phone" as const),
    phone: String(form.get("phone") ?? ""),
    email: String(form.get("email") ?? ""),
  };
  const parsed = signUpSchema.safeParse({ ...values, password: form.get("password") });
  if (!parsed.success) {
    const at = parsed.error.issues[0].path[0];
    return { error: at === "phone" ? "invalid_phone" : at === "email" ? "invalid_email" : "password_too_short", values };
  }
  const d = parsed.data;
  const login = d.by === "email" ? { email: d.email } : { phone: d.phone };

  // 5 tries per hour per network address, whether or not they end in a new account.
  const ip = clientIp(await headers());
  if (!(await verifyTurnstile(String(form.get("cf-turnstile-response") ?? ""), ip))) return { error: "too_many", values };
  if (!(await takeAttempt(`signup:${ip}`, 5, 60 * 60_000))) return { error: "too_many", values };

  const locale = form.get("locale") === "en" ? "en" : "ar";
  let userId: string;
  try {
    const user = await db.user.create({
      // The name comes with the other details; until then the account is pending and cannot open anything.
      data: { ...login, name: "", role: "STUDENT", locale, termsAcceptedAt: new Date(), profilePending: true, passwordHash: await bcrypt.hash(d.password, BCRYPT_COST) },
    });
    userId = user.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      // Never confirm that an account exists. An address is told by mail; a number only gets the advice that fits both cases.
      if (d.by === "phone") return { error: "check_phone", values };
      const ar = locale === "ar";
      // Twice a day at most, so the form cannot be used to fill someone's inbox.
      if (await takeAttempt(`signup-mail:${d.email}`, 2, 86_400_000)) {
        await sendMail({
          to: d.email,
          subject: ar ? "لديك حساب في ذروة" : "You already have a Dhirwa account",
          html: emailLayout(
            ar ? "لديك حساب في ذروة" : "You already have a Dhirwa account",
            [ar ? "سجّل الدخول، أو استخدم «نسيت كلمة المرور» إن لم تتذكرها." : "Sign in, or use \"Forgot password\" if you do not remember it."],
            { href: `${appUrl()}/${locale}/signin`, label: ar ? "تسجيل الدخول" : "Sign in" },
            locale,
          ),
        }).catch(() => {});
      }
      return { error: "check_email", values };
    }
    throw e;
  }
  await logEvent({ name: "signup_completed", userId, props: { method: d.by === "email" ? "email" : "password", src: await currentSrc() } });
  if (d.by === "email") await sendWelcome(userId, d.email, locale);

  await signIn("credentials", {
    login: d.by === "email" ? d.email : d.phone,
    password: d.password,
    redirectTo: completeProfileUrl(locale, safeNext(form.get("next"), ""), false, form.get("type") === "PARENT"),
  });
  return null;
}
