import { appUrl, emailLayout, sendMail } from "@/lib/mail";
import { issueToken, VERIFY_TTL } from "@/lib/tokens";

/** The welcome mail with the link that confirms the address. Sent when an account gets its first address. */
export async function sendWelcome(userId: string, email: string, locale: "ar" | "en") {
  const ar = locale === "ar";
  const token = await issueToken(userId, "VERIFY", VERIFY_TTL);
  const title = ar ? "أهلًا بك في ذروة" : "Welcome to Dhirwa";
  await sendMail({
    to: email,
    subject: title,
    html: emailLayout(
      title,
      [ar ? "تم إنشاء حسابك. أكّد بريدك حتى تصلك الإيصالات وتنبيهات الدروس." : "Your account is ready. Confirm your email so receipts and lesson updates reach you."],
      { href: `${appUrl()}/${locale}/verify/${token}`, label: ar ? "تأكيد البريد" : "Confirm email" },
      locale,
    ),
  });
}
