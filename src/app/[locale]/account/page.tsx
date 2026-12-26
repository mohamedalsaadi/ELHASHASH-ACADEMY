import { pageMetadata } from "@/lib/seo";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { GradePicker } from "@/components/GradePicker";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Link } from "@/i18n/navigation";
import { gradeGroups } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { appUrl } from "@/lib/mail";
import { appPlatform } from "@/lib/app-platform";
import { getOrCreateReferralCode } from "@/lib/referral";
import { GuardianLinkCard } from "@/components/GuardianLinkCard";
import { findReward } from "@/lib/referral-reward";
import { whatsappEnabled } from "@/lib/whatsapp";
import { DeleteAccountForm, ParentCodeForm, PasswordForm, ProfileForm, RequestDeletionForm } from "./AccountForms";
import { sendVerification, setAiConsent, setEmailOptOut, unlinkParent } from "./actions";

export const dynamic = "force-dynamic";

const panel = "grid gap-3 card p-5";
const smallButton = "inline-flex min-h-(--control-h) w-fit items-center rounded-full border border-hairline bg-surface px-3 py-1.5 font-display text-small font-semibold transition-colors duration-(--dur-fast) ease-(--ease-out) hover:bg-raised";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata(params, "/account", "account", { key: "title", noindex: true });
}

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ verified?: string }>;
}) {
  const { locale } = await params;
  const { verified: verifiedParam } = await searchParams;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user) redirect(`/${locale}/signin?next=${encodeURIComponent(`/${locale}/account`)}`);
  const t = await getTranslations("account");

  const u = await db.user.findUnique({
    where: { id: session.user.id },
    include: {
      // As a parent: the linked students. As a student: the linked parents.
      parentLinks: { include: { student: { select: { id: true, name: true, phone: true } } } },
      childLinks: { include: { parent: { select: { id: true, name: true, phone: true } } } },
    },
  });
  if (!u) notFound();

  const verified = Boolean(u.emailVerifiedAt);
  // Phone and Google accounts have no password of their own; a WhatsApp code to their number proves who is asking.
  const canCode = (u.role === "STUDENT" || u.role === "PARENT") && Boolean(u.phone?.startsWith("+")) && whatsappEnabled();
  const ar = locale === "ar";
  // The store apps are learn-only: no receipts with amounts, no invite reward.
  const inApp = Boolean(await appPlatform());
  const receipts = inApp ? [] : await db.order.findMany({
    where: {
      status: { in: ["PAID", "REFUNDED"] },
      OR: [{ userId: u.id }, { beneficiaryId: u.id }],
    },
    orderBy: { paidAt: "desc" },
    take: 20,
    select: {
      id: true,
      currency: true,
      total: true,
      vat: true,
      paidAt: true,
      createdAt: true,
      documents: { where: { kind: "INVOICE" }, select: { id: true, number: true } },
    },
  });
  const day = new Intl.DateTimeFormat(ar ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Dubai" });
  const referral = !inApp && (u.role === "STUDENT" || u.role === "PARENT") ? await getOrCreateReferralCode(u.id) : null;
  const inviteLink = referral ? `${appUrl()}/${locale}/r/${referral.code}` : "";
  const shareText = referral
    ? ar
      ? `جرّب ذروة، دروس تقوية أونلاين لطلاب الثانوية مع مدرّسين: ${inviteLink}`
      : `Try Dhirwa, online revision courses for secondary students with real teachers: ${inviteLink}`
    : "";
  const [reward, friendsEnrolled, rewardPercent] = referral
    ? await Promise.all([
        findReward(u.id),
        db.referral.count({ where: { referrerId: u.id, status: "REWARDED" } }),
        db.platformSetting.findUnique({ where: { id: "singleton" }, select: { referralRewardPercentOff: true } }),
      ]).then(([r, n, s]) => [r, n, s?.referralRewardPercentOff ?? 0] as const)
    : ([null, 0, 0] as const);

  return (
    <main className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-12">
      <h1 className="font-display text-h1 font-semibold">{t("title")}</h1>
      {verifiedParam === "1" && verified && (
        <p role="status" className="rounded-sm border border-up px-3 py-2 text-small text-up">
          {t("verifiedNow")}
        </p>
      )}
      <GuardianLinkCard userId={u.id} />

      <section className={panel}>
        <h2 className="font-display text-h3 font-semibold">{t("profileTitle")}</h2>
        <ProfileForm name={u.name} email={u.email ?? ""} />
        {u.email && (
          <div className="flex flex-wrap items-center gap-3 border-t border-hairline pt-3">
            <span className={`text-small ${verified ? "text-up" : "text-ink-muted"}`}>{verified ? t("verified") : t("unverified")}</span>
            {!verified && (
              <form action={sendVerification}>
                <SubmitButton pendingLabel={t("sending")} className={smallButton}>
                  {t("sendVerification")}
                </SubmitButton>
              </form>
            )}
          </div>
        )}
      </section>

      <section className={panel}>
        <h2 className="font-display text-h3 font-semibold">{t("passwordTitle")}</h2>
        <PasswordForm canCode={canCode} canEmail={(u.role === "STUDENT" || u.role === "PARENT") && Boolean(u.email)} />
      </section>

      {u.email && (
        <section className={panel}>
          <h2 className="font-display text-h3 font-semibold">{t("emailTitle")}</h2>
          <p className="text-small text-ink-muted">{t("emailHint")}</p>
          <form action={setEmailOptOut}>
            <input type="hidden" name="off" value={u.emailOptOutAt ? "0" : "1"} />
            <SubmitButton pendingLabel={t("sending")} className={smallButton}>
              {u.emailOptOutAt ? t("emailResume") : t("emailStop")}
            </SubmitButton>
          </form>
        </section>
      )}

      {u.role === "STUDENT" && (
        <section className={panel}>
          <h2 className="font-display text-h3 font-semibold">{t("aiTitle")}</h2>
          <p className="text-small text-ink-muted">{u.aiConsentAt ? t("aiOn") : t("aiOff")}</p>
          <form action={setAiConsent}>
            <input type="hidden" name="on" value={u.aiConsentAt ? "0" : "1"} />
            <SubmitButton pendingLabel={t("sending")} className={smallButton}>
              {u.aiConsentAt ? t("aiStop") : t("aiStart")}
            </SubmitButton>
          </form>
        </section>
      )}

      <section className={panel}>
        <h2 className="font-display text-h3 font-semibold">{t("appearanceTitle")}</h2>
        <ThemeToggle withLabel className="btn btn-outline w-fit" />
      </section>

      {u.role === "STUDENT" && (
        <section className={panel}>
          <h2 className="font-display text-h3 font-semibold">{t("gradeTitle")}</h2>
          <p className="text-small text-ink-muted">{t("gradeHint")}</p>
          <GradePicker groups={await gradeGroups(locale)} current={u.gradeId} label={t("grade")} save={t("save")} />
        </section>
      )}

      {u.role === "STUDENT" && (
        <section className={panel}>
          <h2 className="font-display text-h3 font-semibold">{t("parentTitle")}</h2>
          <ParentCodeForm />
          {u.childLinks.length > 0 ? (
            <ul className="grid gap-2 border-t border-hairline pt-3">
              {u.childLinks.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-small">{l.parent.name}</span>
                  <form action={unlinkParent}>
                    <input type="hidden" name="id" value={l.id} />
                    <ConfirmButton
                      action={unlinkParent}
                      confirmText={t("confirmUnlink")}
                      className="link-tap text-small text-down underline-offset-4 hover:underline"
                    >
                      {t("unlink")}
                    </ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-small text-ink-muted">{t("noParents")}</p>
          )}
        </section>
      )}

      {u.role === "PARENT" && (
        <section className={panel}>
          <h2 className="font-display text-h3 font-semibold">{t("childrenTitle")}</h2>
          {u.parentLinks.length > 0 ? (
            <ul className="grid gap-2">
              {u.parentLinks.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-small">{l.student.name}</span>
                  <form action={unlinkParent}>
                    <input type="hidden" name="id" value={l.id} />
                    <ConfirmButton
                      action={unlinkParent}
                      confirmText={t("confirmUnlink")}
                      className="link-tap text-small text-down underline-offset-4 hover:underline"
                    >
                      {t("unlink")}
                    </ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-small text-ink-muted">{t("noChildren")}</p>
          )}
          <Link href="/parent" className="link-tap text-small text-pen underline-offset-4 hover:underline">
            {t("openParent")}
          </Link>
        </section>
      )}

      {referral && rewardPercent > 0 && (
        <section className={panel}>
          <h2 className="font-display text-h3 font-semibold">{t("referralTitle")}</h2>
          <p className="text-small text-ink-muted">{t("referralHint", { pct: rewardPercent })}</p>
          <p className="text-label text-ink-muted">{t("referralLink")}</p>
          <p className="break-all text-small" dir="ltr">
            {inviteLink}
          </p>
          <p className="text-label text-ink-muted">{t("referralCodeAlt")}</p>
          <p className="num font-display text-h2 font-bold tracking-wider" dir="ltr">
            {referral.code}
          </p>
          <p className="text-small text-ink-muted">{t("referralHow")}</p>
          {reward && (
            <p role="status" className="text-small font-semibold text-up">
              {t("referralReady", { pct: reward.percentOff ?? 0 })}
            </p>
          )}
          {friendsEnrolled > 0 && <p className="text-small text-ink-muted">{t("referralFriends", { n: friendsEnrolled })}</p>}
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" className={smallButton}>
            {t("referralShare")}
          </a>
        </section>
      )}

      {receipts.length > 0 && (
        <section className={panel}>
          <h2 className="font-display text-h3 font-semibold">{t("receiptsTitle")}</h2>
          <ul className="grid gap-2">
            {receipts.map((o) => {
              const doc = o.documents[0];
              return (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2 text-small">
                  <span className="grid gap-0.5">
                    <span className="num" dir="ltr">
                      {doc?.number ?? o.id}
                    </span>
                    <span className="text-label text-ink-muted">{day.format(o.paidAt ?? o.createdAt)}</span>
                  </span>
                  <span className="num font-semibold">{formatMoney(o.total + o.vat, o.currency, locale)}</span>
                  <span className="flex flex-wrap gap-2">
                    {doc && (
                      <a href={`/api/documents/${doc.id}/pdf`} className="text-pen underline underline-offset-4">
                        {t("receiptPdf")}
                      </a>
                    )}
                    <Link href={`/orders/${o.id}`} className="text-pen underline underline-offset-4">
                      {t("receiptView")}
                    </Link>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(u.role === "STUDENT" || u.role === "PARENT") && (
        <section className={`${panel} border-down/40`}>
          <h2 className="font-display text-h3 font-semibold text-down">{t("dangerTitle")}</h2>
          <DeleteAccountForm canCode={canCode} />
        </section>
      )}

      {u.role === "INSTRUCTOR" && (
        <section className={`${panel} border-down/40`}>
          <h2 className="font-display text-h3 font-semibold text-down">{t("dangerTitle")}</h2>
          <RequestDeletionForm />
        </section>
      )}

      {u.role === "INSTRUCTOR" || u.role === "ADMIN" ? (
        <Link href={u.role === "ADMIN" ? "/admin" : "/teacher"} className="link-tap text-small text-pen underline-offset-4 hover:underline">
          {t("openStaff")}
        </Link>
      ) : null}
    </main>
  );
}
