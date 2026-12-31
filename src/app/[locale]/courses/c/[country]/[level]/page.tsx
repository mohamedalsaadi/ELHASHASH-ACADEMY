import { pick } from "@/lib/content";
import { Motion } from "@/components/motion/Motion";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/Mark";
import { SubjectIcon } from "@/components/brand/SubjectIcon";
import { Link } from "@/i18n/navigation";
import { AppBuy } from "@/components/AppBuy";
import { appOffers } from "@/lib/app-offer";
import { appPlatform } from "@/lib/app-platform";
import { cardInclude, notOnSale } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { canCharge } from "@/lib/gateway";
import { aedPriceOf, cheapestSku, effectivePrice } from "@/lib/pricing-engine";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; country: string; level: string }> }): Promise<Metadata> {
  const { locale, country: slug, level: raw } = await params;
  const level = Number(raw);
  const grade = await db.grade.findFirst({
    where: { country: { code: slug.toUpperCase(), active: true }, level, active: true },
    orderBy: [{ order: "asc" }, { curriculum: "asc" }],
    select: { nameAr: true, nameEn: true },
  });
  if (!grade) return {};
  const name = pick(locale === "ar", grade.nameAr, grade.nameEn);
  return {
    title: name,
    description: locale === "ar" ? `مواد ${name} ودوراتها على ذروة.` : `${name} subjects and courses on Dhirwa.`,
    alternates: alternates(locale, `/courses/c/${slug.toLowerCase()}/${level}`),
  };
}

export default async function GradePage({ params }: { params: Promise<{ locale: string; country: string; level: string }> }) {
  const { locale, country: slug, level: raw } = await params;
  setRequestLocale(locale);
  const code = slug.toUpperCase();
  const level = Number(raw);
  if (!Number.isInteger(level) || level < 1 || level > 12) notFound();
  const ar = locale === "ar";
  const now = new Date();

  const [t, grade] = await Promise.all([
    getTranslations("catalog"),
    db.grade.findFirst({
      where: { country: { code, active: true }, level, active: true },
      orderBy: [{ order: "asc" }, { curriculum: "asc" }],
      include: {
        country: true,
        subjects: { where: { subject: { active: true } }, orderBy: { order: "asc" }, include: { subject: true } },
        courses: {
          where: { published: true, kind: "SCHOOL", subject: { is: { active: true } } },
          orderBy: { createdAt: "asc" },
          include: { ...cardInclude(new Date()), subject: true },
        },
      },
    }),
  ]);
  if (!grade) notFound();

  // The owner's subject list first, then any active subject that has a course but isn't on the list yet.
  const listed = grade.subjects.map((s) => s.subject);
  const extra = grade.courses.flatMap((c) => (c.subject && c.subject.active && !listed.some((s) => s.id === c.subject!.id) ? [c.subject] : []));
  // In a store app the price spot is AppBuy.
  const inApp = Boolean(await appPlatform());
  const tiles = [...listed, ...extra.filter((s, i) => extra.findIndex((x) => x.id === s.id) === i)].map((subject) => {
    const courses = grade.courses.filter((c) => c.subjectId === subject.id);
    // Every teacher's course of this subject lives on the subject page; the tile shows how many and the lowest price.
    const from = cheapestSku(courses.flatMap((c) => c.skus), now);
    const open = courses.filter((c) => !notOnSale(c)).length;
    return { subject, count: courses.length, open, from, aed: from ? aedPriceOf(from, now) : null };
  });
  // What can be bought comes first, then a course that is not on sale, then "coming soon"; the owner's order inside each.
  tiles.sort((a, b) => Number(b.open > 0) - Number(a.open > 0) || Number(b.count > 0) - Number(a.count > 0));
  const live = tiles.filter((x) => x.open > 0).length;
  const card = "flex h-full min-h-44 flex-col gap-3 p-4";

  return (
    <main className="mx-auto grid max-w-(--container-page) gap-14 px-4 py-12 md:py-20">
      <Motion />
      <header className="grid gap-3">
        <p className="flex flex-wrap gap-2 text-small text-ink-muted">
          <Link href="/courses?all=1" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
            {t("title")}
          </Link>
          <span aria-hidden="true" className="rtl:-scale-x-100">‹</span>
          <Link href={`/courses/c/${slug.toLowerCase()}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
            {pick(ar, grade.country.nameAr, grade.country.nameEn)}
          </Link>
          <span aria-hidden="true" className="rtl:-scale-x-100">‹</span>
          {pick(ar, grade.nameAr, grade.nameEn)}
        </p>
        <h1 className="font-display text-display leading-[1.15] font-bold">{t.rich("pickSubject", { grade: pick(ar, grade.nameAr, grade.nameEn), m: (c) => c })}</h1>
        <p className="text-ink-muted">{t("subjectCount", { count: tiles.length, live })}</p>
      </header>

      <ul data-reveal="" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.length === 0 && (
          <li className="col-span-full">
            <EmptyState>
              <p className="text-ink-muted">{t("noSubjects")}</p>
            </EmptyState>
          </li>
        )}
        {tiles.map(({ subject, count, open, from, aed }) => {
          const label = (
            <span className="grid">
              <span className="font-display font-bold">{pick(ar, subject.nameAr, subject.nameEn)}</span>
              <span className="text-label text-ink-muted" lang={ar ? "en" : "ar"}>
                {ar ? subject.nameEn : subject.nameAr}
              </span>
            </span>
          );
          return (
            <li key={subject.id}>
              {count > 0 ? (
                <Link
                  href={`/courses/c/${slug.toLowerCase()}/${level}/${subject.slug}`}
                  className={`${card} card hover-lift`}
                >
                  <SubjectIcon icon={subject.icon} size={44} />
                  {label}
                  <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 border-t border-hairline pt-2 text-small">
                    {open > 0 ? (
                      <span className="text-pen">{t("available", { count: open })}</span>
                    ) : (
                      <>
                        <span className="text-ink-muted">{t("notOnSale")}</span>
                        <span className="text-pen">{t("notifyShort")}</span>
                      </>
                    )}
                    {from && inApp ? (
                      <AppBuy variant="price" offers={appOffers([from], now)} />
                    ) : from && (
                      <span className="grid justify-items-end gap-0.5">
                        <span className="num font-bold">{formatMoney(effectivePrice(from, now), from.currency, locale)}</span>
                        {aed == null || !canCharge("AED") ? (
                          <span className="text-label font-normal text-ink-muted">{t("paySoon")}</span>
                        ) : aed !== effectivePrice(from, now) ? (
                          <span className="text-label font-normal text-ink-muted">{t("chargedInAed", { price: formatMoney(aed, "AED", locale) })}</span>
                        ) : null}
                      </span>
                    )}
                  </span>
                </Link>
              ) : (
                // Not open yet, but not a dead end: the subject page takes "tell me when it opens".
                <Link href={`/courses/c/${slug.toLowerCase()}/${level}/${subject.slug}`} className={`${card} rounded-lg border-2 border-dashed border-field transition-colors duration-(--dur-fast) hover:bg-raised`}>
                  <SubjectIcon icon={subject.icon} size={44} muted />
                  {label}
                  <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 border-t border-hairline pt-2 text-small text-ink-muted">
                    {t("soon")}
                    <span className="text-pen">{t("notifyShort")}</span>
                  </span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
