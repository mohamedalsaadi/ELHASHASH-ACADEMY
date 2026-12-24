import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Example } from "@/components/marketing/ProductPanels";
import { Motion } from "@/components/motion/Motion";
import { pick } from "@/lib/content";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { TeachForm } from "./TeachForm";
import { AbsentPanel, InboxPanel, OncePanel, VideoPanel } from "./TeachPanels";

export const dynamic = "force-dynamic";

// UAE Ministry of Education calendar 2026-2027. After this day the eyebrow goes back to its timeless line.
const TERM_2_STARTS = Date.parse("2027-01-04T00:00:00+04:00");

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "teach" });
  const title = t("title"), description = t("metaDescription");
  // Teachers get this link in messages, so the preview card has to say what it is. Setting openGraph here replaces the
  // layout's, image included, so the shared image is named again.
  const images = ["/opengraph-image"];
  return {
    ...(await pageMetadata(params, "/teach", "teach", { description })),
    openGraph: { title, description, siteName: "Dhirwa", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function TeachPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ar = locale === "ar";
  const [t, th, rows] = await Promise.all([
    getTranslations("teach"),
    getTranslations("home"),
    db.country.findMany({ where: { active: true }, orderBy: { order: "asc" } }),
  ]);
  const countries = rows.map((c) => ({ id: c.id, name: pick(ar, c.nameAr, c.nameEn) }));

  return (
    <main className="overflow-x-clip pb-16 md:pb-28">
      <Motion />

      <section className="mx-auto grid max-w-(--container-page) items-center gap-10 px-4 pt-10 md:pt-24 lg:grid-cols-2 lg:gap-16">
        <div className="as-hero-copy grid justify-items-start gap-5">
          <span className="flex items-center gap-2 text-small font-medium text-ink-muted" style={{ "--i": 0 } as React.CSSProperties}>
            <span aria-hidden="true" className="size-2 rounded-full bg-summit" />
            {t(Date.now() < TERM_2_STARTS ? "eyebrowTerm" : "eyebrow")}
          </span>
          <h1 className="max-w-[14ch] font-display text-display leading-[1.15] font-bold" style={{ "--i": 1 } as React.CSSProperties}>
            {t("headline")}
          </h1>
          <p className="max-w-[44ch] text-lede text-ink-muted" style={{ "--i": 2 } as React.CSSProperties}>
            {t("lede")}
          </p>
          <div className="flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
            <a href="#apply" className="btn btn-primary">
              {t("ctaApply")}
            </a>
            <a href="#how" className="btn btn-outline">
              {t("ctaHow")}
            </a>
          </div>
        </div>
        <div className="card grid gap-4 p-5 md:p-7">
          <div className="flex items-center justify-between gap-3">
            <Example t={th} />
            <span className="text-small font-medium">{t("video.lesson")}</span>
          </div>
          <VideoPanel t={t} />
          <div className="grid gap-1">
            <h2 className="font-display text-h3 font-bold">{t("video.t")}</h2>
            <p className="text-ink-muted">{t("video.b")}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-(--container-page) gap-8 px-4 pt-20 md:gap-10 md:pt-32">
        <h2 className="font-display text-h1 font-bold">{t("features.title")}</h2>
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {(
            [
              { key: "once", panel: <OncePanel t={t} /> },
              { key: "inbox", panel: <InboxPanel t={t} ar={ar} /> },
              { key: "absent", panel: <AbsentPanel t={t} /> },
            ] as const
          ).map(({ key, panel }) => (
            <li key={key} data-reveal="" className="card grid content-start gap-5 p-6">
              <div className="grid gap-2">
                <h3 className="font-display text-h2 font-bold">{t(`features.${key}.t`)}</h3>
                <p className="text-ink-muted">{t(`features.${key}.b`)}</p>
              </div>
              <Example t={th} />
              {panel}
            </li>
          ))}
        </ul>
      </section>

      <section id="how" className="mx-auto grid max-w-(--container-page) gap-8 px-4 pt-20 md:gap-10 md:pt-32">
        <h2 className="font-display text-h1 font-bold">{t("how.title")}</h2>
        <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {(["s1", "s2", "s3", "s4"] as const).map((k, i) => (
            <li key={k} data-reveal="" className="grid content-start gap-1 border-t border-rule pt-4">
              <span aria-hidden="true" className="num text-small font-semibold text-ink-muted">
                {i + 1}
              </span>
              <h3 className="font-display text-h3 font-bold">{t(`how.${k}.t`)}</h3>
              <p className="text-ink-muted">{t(`how.${k}.b`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="apply" className="mx-auto grid max-w-(--container-page) gap-8 px-4 pt-20 md:pt-32 lg:grid-cols-2 lg:gap-16">
        <div className="grid content-start gap-4 lg:sticky lg:top-28 lg:self-start">
          <h2 className="font-display text-h1 font-bold">{t("applyTitle")}</h2>
          <p className="max-w-[52ch] text-ink-muted">{t("intro")}</p>
          <div className="grid max-w-[60ch] gap-1 border-s-2 border-summit ps-4 text-small">
            <h3 className="font-semibold">{t("permit.t")}</h3>
            <p className="text-ink-muted">{t("permit.b")}</p>
          </div>
        </div>
        <div className="card p-5 md:p-8">
          <TeachForm countries={countries} locale={locale} />
        </div>
      </section>
    </main>
  );
}
