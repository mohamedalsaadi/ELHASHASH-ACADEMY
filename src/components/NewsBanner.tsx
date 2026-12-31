import { pick } from "@/lib/content";
import { unstable_cache } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { appPlatform } from "@/lib/app-platform";
import { onSale } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import type { Currency } from "@/lib/pricing-engine";

type Item = {
  kind: "course" | "discount" | "offer";
  id: string;
  at: number;
  titleAr: string;
  titleEn: string;
  href: string | null;
  price?: { was: number; now: number; currency: Currency };
};

const inWindow = (from: string, to: string, now: Date) => ({
  AND: [{ OR: [{ [from]: null }, { [from]: { lte: now } }] }, { OR: [{ [to]: null }, { [to]: { gt: now } }] }],
});

/** A course is news for this long, as on the student home. */
const NEW_FOR = 45 * 86_400_000;
// ponytail: one fixed line for one term. For the next one, change the date and the words, or add an owner offer (placement BAR).
const TERM_2_UNTIL = Date.UTC(2027, 3, 1);

/** The five newest things in the catalogue: new courses that can be bought, running discounts and owner offers, newest first. */
const latest = unstable_cache(
  async (): Promise<Item[]> => {
    const now = new Date();
    const [courses, skus, promos] = await Promise.all([
      db.course.findMany({ where: { published: true, createdAt: { gt: new Date(now.getTime() - NEW_FOR) }, skus: { some: onSale(now) } }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, slug: true, titleAr: true, titleEn: true, createdAt: true } }),
      db.sku.findMany({
        where: { discountPrice: { not: null }, course: { published: true }, AND: [onSale(now), inWindow("discountFrom", "discountTo", now)] },
        orderBy: { discountFrom: "desc" },
        take: 20,
        select: { id: true, price: true, discountPrice: true, currency: true, discountFrom: true, course: { select: { id: true, slug: true, titleAr: true, titleEn: true, createdAt: true } } },
      }),
      db.promotion.findMany({
        where: { active: true, placement: "BAR", ...inWindow("startsAt", "endsAt", now) },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);
    // One discount per course: the deepest one.
    const best = new Map<string, (typeof skus)[number]>();
    for (const s of skus) {
      const cur = best.get(s.course.id);
      if (!cur || s.price - s.discountPrice! > cur.price - cur.discountPrice!) best.set(s.course.id, s);
    }
    const items: Item[] = [
      ...courses.map((c) => ({ kind: "course" as const, id: c.id, at: c.createdAt.getTime(), titleAr: c.titleAr, titleEn: c.titleEn, href: `/courses/${c.slug}` })),
      ...[...best.values()].map((s) => ({
        kind: "discount" as const,
        id: s.id,
        at: (s.discountFrom ?? s.course.createdAt).getTime(),
        titleAr: s.course.titleAr,
        titleEn: s.course.titleEn,
        href: `/courses/${s.course.slug}`,
        price: { was: s.price, now: s.discountPrice!, currency: s.currency as Currency },
      })),
      ...promos.map((p) => ({ kind: "offer" as const, id: p.id, at: (p.startsAt ?? p.createdAt).getTime(), titleAr: p.titleAr, titleEn: p.titleEn, href: p.href })),
    ];
    return items.sort((a, b) => b.at - a.at).slice(0, 5);
  },
  ["news-banner"],
  { revalidate: 300 },
);

/** A static strip above the header. No autoplay or marquee: on a phone the row scrolls sideways under the finger. */
export async function NewsBanner() {
  // The store apps show no prices and no offers, only new courses.
  const inApp = Boolean(await appPlatform());
  const items = (await latest()).filter((it) => !inApp || it.kind === "course");
  // Nothing new to buy: say what is coming instead.
  const soon = !items.length && Date.now() < TERM_2_UNTIL;
  if (!items.length && !soon) return null;
  const [t, locale] = await Promise.all([getTranslations("news"), getLocale()]);
  const ar = locale === "ar";
  return (
    <aside aria-label={t("label")} className="bg-surface text-ink">
      <div className="mx-auto flex max-w-(--container-page) items-center gap-4 px-4">
        <span className="shrink-0 text-label font-semibold">{t("label")}</span>
        <ul className="flex snap-x gap-6 overflow-x-auto text-small [scrollbar-width:none]">
          {soon && (
            <li className="shrink-0">
              <Link href="/courses" className="flex min-h-11 items-center whitespace-nowrap font-medium underline-offset-4 hover:underline">
                {t("term2")}
              </Link>
            </li>
          )}
          {items.map((it) => {
            const body = (
              <>
                <span className="text-ink-muted">{t(it.kind)}</span>
                <span className="font-medium">{pick(ar, it.titleAr, it.titleEn)}</span>
                {it.price && (
                  <span className="num">
                    <s className="text-ink-muted">{formatMoney(it.price.was, it.price.currency, locale)}</s>{" "}
                    <span className="font-semibold">{formatMoney(it.price.now, it.price.currency, locale)}</span>
                  </span>
                )}
              </>
            );
            const cls = "flex min-h-11 shrink-0 snap-start items-center gap-2 whitespace-nowrap";
            return (
              <li key={`${it.kind}-${it.id}`} className="shrink-0">
                {!it.href ? (
                  <span className={cls}>{body}</span>
                ) : it.href.startsWith("/") ? (
                  <Link href={it.href} className={`${cls} underline-offset-4 hover:underline`}>{body}</Link>
                ) : (
                  <a href={it.href} target="_blank" rel="noopener noreferrer" className={`${cls} underline-offset-4 hover:underline`}>{body}</a>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
