import { pageMetadata } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthShell } from "@/app/[locale]/signin/AuthShell";
import { logEventLater } from "@/lib/analytics";
import { db } from "@/lib/db";
import { gradeGroups } from "@/lib/catalog";
import { countryOfGrade } from "@/lib/guardian";
import { cookiePending } from "@/lib/pending";
import { completeProfileUrl, homeAfterProfile, profileAsk } from "@/lib/profile";
import { safeNext } from "@/lib/safe-redirect";
import { whatsappEnabled } from "@/lib/whatsapp";
import { ProfileForm } from "./ProfileForm";
import { Resume } from "./Resume";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata(params, "/complete-profile", "signup", { key: "completeTitle", noindex: true });
}

export default async function CompleteProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; phone?: string; type?: string }>;
}) {
  const { locale } = await params;
  const { next: rawNext, phone: phoneParam, type } = await searchParams;
  setRequestLocale(locale);
  // The page the student was heading to (a course, the cart); only a same-site path is kept.
  const next = safeNext(rawNext, "");
  // Checkout sends `phone=1`: an older account is asked for its number only when it is about to pay.
  const askPhone = phoneParam === "1";

  const session = await auth();
  if (!session?.user) redirect(`/${locale}/signin?next=${encodeURIComponent(completeProfileUrl(locale, next, askPhone))}`);
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, name: true, email: true, phone: true, gradeId: true, dateOfBirth: true, profilePending: true },
  });
  if (!user) redirect(`/${locale}/signin`);

  const t = await getTranslations("signup");
  const ask = profileAsk(user, askPhone);
  if (!ask) {
    if (!(await cookiePending(await headers()))) redirect(await homeAfterProfile(locale, user, next));
    return (
      <AuthShell>
        <h1 className="font-display text-h1 font-semibold">{t("resumeTitle")}</h1>
        <Resume locale={locale} next={next} label={t("completeSubmit")} />
      </AuthShell>
    );
  }
  if (user.profilePending) void logEventLater({ name: "profile_viewed", userId: session.user.id, dedupeScope: "profile" });

  return (
    <AuthShell>
      <h1 className="font-display text-h1 font-semibold">{t("completeTitle")}</h1>
      <p className="auth-lede text-ink-muted">{user.profilePending ? t("completeNewHint") : ask.grade || ask.dob ? t("completeHint") : t("completePhoneHint")}</p>
      <ProfileForm
        groups={ask.grade ? await gradeGroups(locale) : []}
        locale={locale}
        next={next}
        ask={ask}
        askPhone={askPhone}
        countryCode={ask.grade ? null : ((await countryOfGrade(user.gradeId)) ?? null)}
        parent={type === "PARENT"}
        whatsapp={whatsappEnabled()}
      />
    </AuthShell>
  );
}
