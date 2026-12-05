import { getLocale, getTranslations } from "next-intl/server";
import { Wordmark } from "@/components/brand/Mark";
import { Link } from "@/i18n/navigation";
import { InstallApp } from "@/components/InstallApp";
import { getSeller } from "@/components/SellerLine";
import { appPlatform } from "@/lib/app-platform";
import { CONTACT_EMAIL } from "@/lib/site";

const footLink = "inline-flex min-h-11 min-w-11 items-center transition-colors duration-(--dur-fast) ease-(--ease-out) hover:text-ink";

export async function SiteFooter() {
  const [t, locale, seller, app] = await Promise.all([getTranslations("footer"), getLocale(), getSeller(), appPlatform()]);
  // The store apps have no website footer: help and legal links live in the "More" sheet.
  if (app) return null;
  // The store apps sell nothing, so the refund policy stays on the website; "install" makes no sense inside an app.
  const links = (["terms", "refund", "privacy", "accessibility", "faq", "contact", "suggest", "delete-account"] as const).filter((k) => !app || k !== "refund");
  const operator = [seller.name, seller.address].filter(Boolean).join(locale === "ar" ? "، " : ", ");
  return (
    <footer className="mt-24 border-t border-hairline print:hidden">
      <div className="mx-auto grid max-w-(--container-page) gap-6 px-4 py-10 text-small text-ink-muted">
        <div className="grid justify-items-start gap-2">
          <span className="text-ink">
            <Wordmark locale={locale} className="text-[1.35rem]" />
          </span>
          <span>{t("tagline")}</span>
          {operator && <span>{operator}</span>}
          {seller.licence && <span>{t("sellerLicence", { no: seller.licence })}</span>}
        </div>
        <nav aria-label={t("legalNav")} className="flex flex-wrap items-center gap-x-6">
          {links.map((k) => (
            <Link key={k} href={`/${k}`} className={footLink}>
              {t(k === "delete-account" ? "deleteAccount" : k)}
            </Link>
          ))}
          <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className={`${footLink} [overflow-wrap:anywhere]`}>
            {CONTACT_EMAIL}
          </a>
          {!app && <InstallApp />}
        </nav>
        <span className="border-t border-hairline pt-5 text-label">© {new Date().getFullYear()} {t("rights")}</span>
      </div>
    </footer>
  );
}
