import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/Mark";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { field } from "@/components/ui/form";
import { loadCourseBooks, loadGatewayBooks, loadPlatformBook, loadRecentTransfers } from "@/lib/books";
import { formatMoney, minorPerUnit } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { requireAdmin } from "@/lib/staff";
import { AdminNav, panel } from "../AdminNav";
import { recordCashout, recordTransfer, syncZiinaFees } from "./actions";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata(params, "/admin/books", "office", { key: "nav.books", noindex: true });
}

/** The owner's books: owed per teacher and course, the transfer log, what each gateway holds and kept, and what is left to Dhirwa. */
export default async function AdminBooksPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations("books");
  const ar = locale === "ar";
  const [books, gateways, platform, transfers] = await Promise.all([loadCourseBooks(), loadGatewayBooks(), loadPlatformBook(), loadRecentTransfers()]);
  const date = new Intl.DateTimeFormat(ar ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Dubai" });
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(new Date());
  const title = (b: { titleAr: string; titleEn: string }) => (ar ? b.titleAr : b.titleEn);
  const step = (c: Parameters<typeof minorPerUnit>[0]) => (minorPerUnit(c) === 1000 ? "0.001" : "0.01");

  return (
    <main className="mx-auto grid max-w-5xl gap-8 px-4 py-12">
      <AdminNav current="books" />
      <p className="text-small text-ink-muted">{t("hint")}</p>

      <section className="grid gap-3">
        <h2 className="font-display text-h2 font-semibold">{t("teachers")}</h2>
        {books.length === 0 ? (
          <EmptyState>
            <p className="text-ink-muted">{t("none")}</p>
          </EmptyState>
        ) : (
          books.map((b) => (
            <section key={`${b.instructorId}${b.courseId}${b.currency}`} className={panel}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-display text-h3 font-semibold">{b.teacher}</p>
                  <p className="text-small text-ink-muted">{title(b)}</p>
                </div>
                <p className="num font-display text-h3 font-semibold">
                  {b.owed === 0 ? t("settled") : b.owed < 0 ? `${t("ahead")} ${formatMoney(-b.owed, b.currency, locale)}` : `${t("owed")} ${formatMoney(b.owed, b.currency, locale)}`}
                </p>
              </div>
              <dl className="num grid grid-cols-2 gap-2 text-small sm:grid-cols-4">
                <div><dt className="text-label text-ink-muted">{t("sold")}</dt><dd>{b.sales}{b.refunds > 0 && ` (${t("refunded")} ${b.refunds})`}</dd></div>
                <div><dt className="text-label text-ink-muted">{t("earned")}</dt><dd>{formatMoney(b.earned, b.currency, locale)}</dd></div>
                <div><dt className="text-label text-ink-muted">{t("sent")}</dt><dd>{formatMoney(b.paid, b.currency, locale)}</dd></div>
                <div><dt className="text-label text-ink-muted">{t("owed")}</dt><dd>{formatMoney(b.owed, b.currency, locale)}</dd></div>
              </dl>
              <details>
                <summary className="cursor-pointer text-small font-medium">{t("record")}</summary>
                <form action={recordTransfer} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="instructorId" value={b.instructorId} />
                  <input type="hidden" name="courseId" value={b.courseId} />
                  <input type="hidden" name="currency" value={b.currency} />
                  <label className="grid gap-1 text-label">
                    {t("amount")} ({b.currency})
                    <input name="amount" type="number" step={step(b.currency)} required defaultValue={b.owed > 0 ? b.owed / minorPerUnit(b.currency) : undefined} className={field} />
                  </label>
                  <label className="grid gap-1 text-label">
                    {t("reference")}
                    <input name="reference" required minLength={3} maxLength={100} dir="auto" className={field} />
                  </label>
                  <label className="grid gap-1 text-label">
                    {t("date")}
                    <input name="paidAt" type="date" required defaultValue={today} className={field} />
                  </label>
                  <label className="grid gap-1 text-label">
                    {t("note")}
                    <input name="note" maxLength={300} dir="auto" className={field} />
                  </label>
                  <SubmitButton showSaved={false} className="btn btn-primary w-fit text-small">{t("save")}</SubmitButton>
                </form>
              </details>
            </section>
          ))
        )}
      </section>

      <section className="grid gap-2">
        <h2 className="font-display text-h2 font-semibold">{t("log")}</h2>
        {transfers.length === 0 ? (
          <p className="text-small text-ink-muted">{t("noLog")}</p>
        ) : (
          <ul className="grid gap-2">
            {transfers.map((r) => (
              <li key={r.id} className="num flex flex-wrap items-baseline justify-between gap-2 rounded-sm border border-hairline p-3 text-small">
                <span>{r.instructor.name} · <span className="text-ink-muted">{title(r)}</span></span>
                <span className="font-medium">{formatMoney(r.amount, r.currency, locale)}</span>
                <span className="text-ink-muted">{date.format(r.paidAt)} · {r.reference}{r.note ? ` · ${r.note}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="font-display text-h2 font-semibold">{t("gateways")}</h2>
        <p className="text-small text-ink-muted">{t("gatewaysHint")}</p>
        {gateways.map((g) => (
          <section key={g.gateway} className={panel}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-h3 font-semibold">{g.gateway}</p>
              <p className="num font-display text-h3 font-semibold">{t("holding")} {formatMoney(g.holding, "AED", locale)}</p>
            </div>
            <dl className="num grid grid-cols-3 gap-2 text-small">
              <div><dt className="text-label text-ink-muted">{t("collected")}</dt><dd>{formatMoney(g.collected, "AED", locale)}</dd></div>
              <div><dt className="text-label text-ink-muted">{t("fees")}</dt><dd>{formatMoney(g.fees, "AED", locale)}</dd></div>
              <div><dt className="text-label text-ink-muted">{t("cashedOut")}</dt><dd>{formatMoney(g.cashedOut, "AED", locale)}</dd></div>
            </dl>
            {g.feesMissing > 0 && (
              <form action={syncZiinaFees} className="flex flex-wrap items-center gap-3">
                <span className="num text-small text-ink-muted">{t("feesMissing", { n: g.feesMissing })}</span>
                {g.gateway === "ZIINA" && <SubmitButton showSaved={false} className="btn btn-outline w-fit text-small">{t("syncFees")}</SubmitButton>}
              </form>
            )}
            {g.gateway !== "MANUAL" && (
              <details>
                <summary className="cursor-pointer text-small font-medium">{t("cashout")}</summary>
                <form action={recordCashout} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="gateway" value={g.gateway} />
                  <label className="grid gap-1 text-label">
                    {t("amount")} (AED)
                    <input name="amount" type="number" step="0.01" required className={field} />
                  </label>
                  <label className="grid gap-1 text-label">
                    {t("reference")}
                    <input name="reference" required minLength={2} maxLength={100} dir="auto" className={field} />
                  </label>
                  <label className="grid gap-1 text-label">
                    {t("date")}
                    <input name="receivedAt" type="date" required defaultValue={today} className={field} />
                  </label>
                  <label className="grid gap-1 text-label">
                    {t("note")}
                    <input name="note" maxLength={300} dir="auto" className={field} />
                  </label>
                  <SubmitButton showSaved={false} className="btn btn-primary w-fit text-small">{t("cashoutSave")}</SubmitButton>
                </form>
              </details>
            )}
          </section>
        ))}
      </section>

      <section className={panel}>
        <h2 className="font-display text-h2 font-semibold">{t("platform")}</h2>
        <dl className="num grid grid-cols-3 gap-2 text-small">
          <div><dt className="text-label text-ink-muted">{t("platformShare")}</dt><dd>{formatMoney(platform.platformFee, "AED", locale)}</dd></div>
          <div><dt className="text-label text-ink-muted">{t("gatewayFees")}</dt><dd>{formatMoney(platform.gatewayFees, "AED", locale)}</dd></div>
          <div><dt className="text-label text-ink-muted">{t("kept")}</dt><dd className="font-display text-h3 font-semibold">{formatMoney(platform.kept, "AED", locale)}</dd></div>
        </dl>
        <p className="text-label text-ink-muted">{t("feeNote")}</p>
      </section>
    </main>
  );
}
