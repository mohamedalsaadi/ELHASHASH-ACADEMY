import { pageMetadata } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthShell } from "@/app/[locale]/signin/AuthShell";
import { field } from "@/components/ui/form";
import { PhoneField } from "@/components/ui/PhoneField";
import { Req } from "@/components/ui/Req";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { gradeGroups } from "@/lib/catalog";
import { missingProfile } from "@/lib/profile-gate";
import { completeProfile } from "./actions";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata(params, "/complete-profile", "signup", { key: "completeTitle", noindex: true });
}

export default async function CompleteProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { locale } = await params;
  const { error } = await searchParams;
  setRequestLocale(locale);

  const session = await auth();
  if (!session?.user) redirect(`/${locale}/signin?next=${encodeURIComponent(`/${locale}/complete-profile`)}`);
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, phone: true, gradeId: true, termsAcceptedAt: true },
  });
  if (!user) redirect(`/${locale}/signin`);
  const missing = missingProfile(user);
  if (missing.length === 0) redirect(user.role === "PARENT" ? `/${locale}/parent` : user.role === "ADMIN" ? `/${locale}/admin` : user.role === "INSTRUCTOR" ? `/${locale}/teacher` : `/${locale}`);
  const needGrade = missing.includes("grade");
  // A student finishing the full form ticks the terms again; otherwise only a person whose acceptance is out of date does.
  const needTerms = missing.includes("terms") || needGrade;

  const t = await getTranslations("signup");
  const tc = await getTranslations("common");
  const groups = await gradeGroups(locale);

  return (
    <AuthShell>
      <h1 className="font-display text-h1 font-semibold">{t("completeTitle")}</h1>
      <p className="text-small text-ink-muted">{t(needGrade ? "completeHint" : user.phone ? "completeTermsHint" : "completePhoneHint")}</p>
      <form action={completeProfile} className="grid gap-4">
        <input type="hidden" name="locale" value={locale} />
        <p className="text-label text-ink-muted">{tc("requiredNote")}</p>
        {!user.phone && (
          <div className="grid gap-2 text-label text-ink-muted">
            <Req>{t("phone")}</Req>
            <PhoneField />
            <span className="text-label">{t("phoneHint")}</span>
          </div>
        )}
        {needGrade && (
          <>
        <label className="grid gap-2 text-label text-ink-muted">
          <Req>{t("grade")}</Req>
          <select name="gradeId" required defaultValue="" className={field}>
            <option value="" disabled>
              {t("gradePick")}
            </option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-label text-ink-muted">
          <Req>{t("dateOfBirth")}</Req>
          <input type="date" name="dateOfBirth" required max={new Date().toISOString().slice(0, 10)} dir="ltr" className={field} />
          <span className="text-label">{t("dateOfBirthHint")}</span>
        </label>
        <label className="grid gap-2 text-label text-ink-muted">
          {t("guardianName")}
          <input name="guardianName" autoComplete="name" minLength={2} maxLength={80} dir="auto" className={field} />
          <span className="text-label">{t("guardianHint")}</span>
        </label>
        <div className="grid gap-2 text-label text-ink-muted">
          {t("guardianPhone")}
          <PhoneField name="guardianPhone" required={false} />
          <span className="text-label">{t("guardianPhoneHint")}</span>
        </div>
        <label className="grid gap-2 text-label text-ink-muted">
          {t("guardianEmail")}
          <input type="email" name="guardianEmail" autoComplete="email" dir="ltr" className={field} />
          <span className="text-label">{t("guardianEmailHint")}</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 text-small">
          <input type="checkbox" name="guardianConsent" className="size-5 shrink-0" />
          <span>{t("guardianConsent")}</span>
        </label>
          </>
        )}
        {needTerms && (
        <label className="flex min-h-11 items-center gap-3 text-small">
          <input type="checkbox" name="acceptTerms" required className="size-5 shrink-0" />
          <span>
            <span aria-hidden="true" className="text-down">* </span>
            {t.rich("acceptTerms", {
              terms: (chunks) => (
                <Link href="/terms" className="text-ink underline underline-offset-4">
                  {chunks}
                </Link>
              ),
              privacy: (chunks) => (
                <Link href="/privacy" className="text-ink underline underline-offset-4">
                  {chunks}
                </Link>
              ),
            })}
          </span>
        </label>
        )}
        {error && (
          <p role="alert" className="text-small text-down">
            {t.has(`errors.${error}`) ? t(`errors.${error}`) : t("errors.invalid_phone")}
          </p>
        )}
        <button className="btn btn-primary">{t("completeSubmit")}</button>
      </form>
    </AuthShell>
  );
}
