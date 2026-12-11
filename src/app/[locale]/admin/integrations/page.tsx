import { getTranslations, setRequestLocale } from "next-intl/server";
import { gaps, integrationStatus, type Severity, type Surface } from "@/lib/integrations";
import { pageMetadata } from "@/lib/seo";
import { requireAdmin } from "@/lib/staff";
import { AdminNav, panel, table } from "../AdminNav";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata(params, "/admin/integrations", "office", { key: "nav.integrations", noindex: true });
}

/**
 * Which outside services are connected, for the website and the store apps. Reads only whether each variable is set; a value
 * is never read out or shown. The list lives in `src/lib/integrations.ts` and a test keeps it complete.
 */
export default async function AdminIntegrationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations("office.integrations");
  const status = integrationStatus();
  const open = gaps(status);
  const surface = (s: Surface) => t(`surface.${s}`);
  const severity = (s: Severity) => t(`severity.${s}`);
  const off = (id: string) => t(`items.${id}.off`);
  const action = (id: string) => (t.has(`items.${id}.action`) ? t(`items.${id}.action`) : off(id));

  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-4 py-12">
      <AdminNav current="integrations" />
      <p className="text-small text-ink-muted">{t("hint")}</p>

      <section className={panel}>
        <h2 className="font-display text-h3 font-semibold">{t("summary")}</h2>
        <p className="text-small">{open.length === 0 ? t("allGood") : t("gaps", { n: open.length })}</p>
        {open.length > 0 && (
          <ul className="list-disc ps-5 text-small">
            {open.map(({ integration, missing }) => (
              <li key={integration.id}>
                <strong dir="auto">{integration.name}</strong>
                <br />
                {action(integration.id)} <span dir="ltr" className="num inline-block text-ink-muted">({missing.join(", ")})</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={panel}>
        <div className="overflow-x-auto">
          <table className={table}>
            <thead>
              <tr>
                <th>{t("service")}</th>
                <th>{t("state")}</th>
                <th>{t("for")}</th>
                <th>{t("whenOff")}</th>
              </tr>
            </thead>
            <tbody>
              {status.map(({ integration, on, missing }) => (
                <tr key={integration.id}>
                  <td className="font-medium"><span dir="auto">{integration.name}</span></td>
                  <td>
                    <span className="font-semibold">{on ? t("on") : t("off")}</span>
                    {!on && <span className="block text-label text-ink-muted">{severity(integration.severity)}</span>}
                    {!on && <span dir="ltr" className="num block text-start text-label text-ink-muted">{missing.join(", ")}</span>}
                  </td>
                  <td>{surface(integration.surface)}</td>
                  <td className="text-ink-muted">{off(integration.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-label text-ink-muted">{t("note")}</p>
      </section>
    </main>
  );
}
